const { DEFAULT_SCORING_RULES, getCurrentMonthKey, parseJson, rowToMatch } = require('./db');

const COUNTRY_NEIGHBORS = {
  india: ['india', 'sri lanka', 'bangladesh', 'uae', 'pakistan', 'australia', 'england'],
  pakistan: ['pakistan', 'uae', 'sri lanka', 'bangladesh', 'india', 'england'],
  'sri lanka': ['sri lanka', 'india', 'bangladesh', 'uae', 'pakistan'],
  bangladesh: ['bangladesh', 'india', 'sri lanka', 'uae', 'pakistan'],
  australia: ['australia', 'new zealand', 'india', 'sri lanka', 'south africa'],
  'new zealand': ['new zealand', 'australia', 'india', 'england'],
  england: ['england', 'uae', 'south africa', 'india', 'usa'],
  uk: ['england', 'uae', 'south africa', 'india', 'usa'],
  'united kingdom': ['england', 'uae', 'south africa', 'india', 'usa'],
  'south africa': ['south africa', 'uae', 'england', 'australia', 'india'],
  'west indies': ['usa', 'england', 'south africa', 'india'],
  usa: ['usa', 'england', 'uae', 'australia'],
  'united states': ['usa', 'england', 'uae', 'australia'],
  canada: ['usa', 'england', 'uae'],
  uae: ['uae', 'pakistan', 'india', 'sri lanka', 'bangladesh'],
};

function mergeRules(base, patch) {
  return {
    winner: { ...base.winner, ...(patch.winner || {}) },
    team_score: { ...base.team_score, ...(patch.team_score || {}) },
    player_runs: { ...base.player_runs, ...(patch.player_runs || {}) },
    top_bowler: { ...base.top_bowler, ...(patch.top_bowler || {}) },
  };
}

async function getScoringRules(db) {
  const row = await db.queryOne('SELECT config_json, updated_at FROM scoring_rules WHERE id = 1');
  if (!row) return { ...DEFAULT_SCORING_RULES };
  return mergeRules(DEFAULT_SCORING_RULES, parseJson(row.config_json, {}));
}

async function updateScoringRules(db, patch) {
  const current = await getScoringRules(db);
  const next = mergeRules(current, patch || {});
  const numericFields = [
    ['winner', 'exactPoints'],
    ['team_score', 'maxPoints'],
    ['team_score', 'exactBonus'],
    ['team_score', 'maxDiff'],
    ['team_score', 'minPartialPoints'],
    ['player_runs', 'maxPoints'],
    ['player_runs', 'exactBonus'],
    ['player_runs', 'maxDiff'],
    ['player_runs', 'minPartialPoints'],
    ['top_bowler', 'top1Points'],
    ['top_bowler', 'top2Points'],
    ['top_bowler', 'top3Points'],
    ['top_bowler', 'perWicketFallback'],
  ];
  for (const [group, key] of numericFields) {
    const val = Number(next[group][key]);
    if (!Number.isFinite(val) || val < 0) {
      throw new Error(`Invalid scoring rule value for ${group}.${key}`);
    }
    next[group][key] = Math.round(val);
  }
  const nowIso = new Date().toISOString();
  await db.execute('UPDATE scoring_rules SET config_json = $1, updated_at = $2 WHERE id = 1', [
    JSON.stringify(next),
    nowIso,
  ]);
  return next;
}

function resolveWinningTeamId(match) {
  if (match.winningTeamId) return match.winningTeamId;
  const result = (match.result || '').toLowerCase();
  if (!result) return null;
  if (result.includes(match.team1.name.toLowerCase())) return match.team1.id;
  if (result.includes(match.team2.name.toLowerCase())) return match.team2.id;
  return null;
}

function computePartialDistanceScore(predicted, actual, rule) {
  const diff = Math.abs(predicted - actual);
  if (diff === 0) {
    return {
      points: rule.maxPoints + rule.exactBonus,
      breakdown: `Exact match (${actual}) -> ${rule.maxPoints} + ${rule.exactBonus} bonus`,
    };
  }
  if (diff <= rule.maxDiff && rule.maxDiff > 0) {
    const scaled = Math.round(rule.maxPoints * (1 - diff / rule.maxDiff));
    const points = Math.max(rule.minPartialPoints, scaled);
    return {
      points,
      breakdown: `Predicted ${predicted}, actual ${actual} (diff ${diff}) -> ${points} pts`,
    };
  }
  return {
    points: 0,
    breakdown: `Predicted ${predicted}, actual ${actual} (diff ${diff} > ${rule.maxDiff}) -> 0 pts`,
  };
}

function rankMatchBowlers(match) {
  const byBowler = new Map();
  for (const inn of match.innings || []) {
    for (const b of inn.bowling || []) {
      const key = b.playerName.trim().toLowerCase();
      const prev = byBowler.get(key) || {
        playerName: b.playerName,
        wickets: 0,
        runs: 0,
        balls: 0,
        maidens: 0,
      };
      prev.wickets += Number(b.wickets || 0);
      prev.runs += Number(b.runs || 0);
      prev.balls += Number(b.balls || 0);
      prev.maidens += Number(b.maidens || 0);
      byBowler.set(key, prev);
    }
  }
  const list = Array.from(byBowler.values()).map((b) => ({
    ...b,
    economy: b.balls > 0 ? (b.runs * 6) / b.balls : 999,
  }));
  list.sort((a, b) => {
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    if (a.economy !== b.economy) return a.economy - b.economy;
    return a.runs - b.runs;
  });
  return list;
}

function scorePrediction(prediction, match, rules) {
  const type = prediction.prediction_type;
  const predictedVal = String(prediction.predicted_value || '').trim();

  if (type === 'winner') {
    const winnerId = resolveWinningTeamId(match);
    if (!winnerId) {
      return { points: 0, breakdown: 'No winning team recorded -> 0 pts' };
    }
    const correct = predictedVal.toLowerCase() === winnerId.toLowerCase();
    const winnerName = winnerId === match.team1.id ? match.team1.name : match.team2.name;
    return correct
      ? { points: rules.winner.exactPoints, breakdown: `Correct winner (${winnerName}) -> ${rules.winner.exactPoints} pts` }
      : { points: 0, breakdown: `Actual winner: ${winnerName} -> 0 pts` };
  }

  if (type === 'team_score') {
    const predictedRuns = Number.parseInt(predictedVal, 10);
    const targetTeamId = prediction.target_team_id || match.team1.id;
    const matchingInnings = (match.innings || []).filter(
      (inn) => inn.battingTeam && inn.battingTeam.id === targetTeamId
    );
    if (matchingInnings.length === 0 || !Number.isFinite(predictedRuns)) {
      return { points: 0, breakdown: 'Target team did not bat -> 0 pts' };
    }
    const actualRuns = matchingInnings[matchingInnings.length - 1].runs;
    return computePartialDistanceScore(predictedRuns, actualRuns, rules.team_score);
  }

  if (type === 'player_runs') {
    const predictedRuns = Number.parseInt(predictedVal, 10);
    const targetPlayer = (prediction.target_player_name || '').trim().toLowerCase();
    if (!targetPlayer || !Number.isFinite(predictedRuns)) {
      return { points: 0, breakdown: 'Invalid player runs prediction -> 0 pts' };
    }
    let found = false;
    let actualRuns = 0;
    for (const inn of match.innings || []) {
      for (const bat of inn.batting || []) {
        if (bat.playerName.trim().toLowerCase() === targetPlayer) {
          found = true;
          actualRuns += Number(bat.runs || 0);
        }
      }
    }
    if (!found) {
      actualRuns = 0;
    }
    return computePartialDistanceScore(predictedRuns, actualRuns, rules.player_runs);
  }

  if (type === 'top_bowler') {
    const ranked = rankMatchBowlers(match);
    const targetKey = predictedVal.toLowerCase();
    const idx = ranked.findIndex((b) => b.playerName.trim().toLowerCase() === targetKey);
    if (idx === -1 || ranked[idx].wickets === 0) {
      return {
        points: 0,
        breakdown: `${predictedVal} took 0 wickets -> 0 pts`,
      };
    }
    const b = ranked[idx];
    const topWickets = ranked[0].wickets;
    let points = rules.top_bowler.perWicketFallback;
    let tierLabel = 'wicket taker';
    if (idx === 0) {
      points = rules.top_bowler.top1Points;
      tierLabel = '#1 top bowler';
    } else if (idx === 1 || b.wickets === topWickets) {
      points = rules.top_bowler.top2Points;
      tierLabel = b.wickets === topWickets ? 'tied top wickets' : '#2 bowler';
    } else if (idx === 2 || b.wickets >= 2) {
      points = rules.top_bowler.top3Points;
      tierLabel = '#3 / multi-wicket bowler';
    }
    return {
      points,
      breakdown: `${b.playerName}: ${b.wickets}/${b.runs} (${tierLabel}) -> ${points} pts`,
    };
  }

  return { points: 0, breakdown: 'Unknown prediction type' };
}

async function getActiveMonthKey(db) {
  const row = await db.queryOne(
    "SELECT month_key FROM monthly_competitions WHERE status = 'active' ORDER BY month_key DESC LIMIT 1"
  );
  if (row) return row.month_key;
  const fallback = getCurrentMonthKey();
  await db.execute(
    "INSERT INTO monthly_competitions (month_key, status) VALUES ($1, 'active') ON CONFLICT (month_key) DO NOTHING",
    [fallback]
  );
  return fallback;
}

async function selectEligibleSeriesForWinner(db, winnerCountry, referenceDateIso) {
  const refDate = (referenceDateIso || new Date().toISOString()).slice(0, 10);
  let seriesList = await db.query(
    'SELECT * FROM upcoming_series WHERE start_date >= $1 ORDER BY start_date ASC',
    [refDate]
  );

  if (seriesList.length === 0) {
    seriesList = await db.query('SELECT * FROM upcoming_series ORDER BY start_date ASC');
  }
  if (seriesList.length === 0) {
    return {
      seriesName: 'International Cricket Showcase',
      country: winnerCountry || 'India',
      venueCity: 'TBD',
    };
  }

  const normalized = (winnerCountry || '').trim().toLowerCase();
  const preferredCountries = COUNTRY_NEIGHBORS[normalized] || [normalized];

  for (const candidate of preferredCountries) {
    const hit = seriesList.find((s) => s.country.toLowerCase() === candidate);
    if (hit) {
      return {
        seriesName: hit.series_name,
        country: hit.country,
        venueCity: hit.venue_city,
      };
    }
  }

  const first = seriesList[0];
  return {
    seriesName: first.series_name,
    country: first.country,
    venueCity: first.venue_city,
  };
}

function nextMonthKey(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const nextDate = new Date(Date.UTC(y, m, 1));
  return getCurrentMonthKey(nextDate);
}

async function closeMonth(db, monthKey, options = {}) {
  const comp = await db.queryOne(
    'SELECT month_key, status FROM monthly_competitions WHERE month_key = $1',
    [monthKey]
  );
  if (!comp) {
    throw new Error(`Competition month ${monthKey} not found`);
  }
  if (comp.status === 'closed') {
    return { alreadyClosed: true, monthKey };
  }

  const nowIso = (options.closedAt ? new Date(options.closedAt) : new Date()).toISOString();

  return db.transaction(async (tx) => {
    const standings = await tx.query(
      `
        SELECT
          mup.user_id,
          mup.points,
          mup.predictions_count,
          u.username,
          u.country
        FROM monthly_user_points mup
        JOIN users u ON u.id = mup.user_id
        WHERE mup.month_key = $1
        ORDER BY mup.points DESC, mup.predictions_count DESC, u.id ASC
      `,
      [monthKey]
    );

    const archived = [];
    const rewards = [];

    for (let index = 0; index < standings.length; index += 1) {
      const row = standings[index];
      const rank = index + 1;
      await tx.execute(
        `
          INSERT INTO monthly_leaderboard_archives (
            month_key, user_id, username, country, total_points, final_rank, archived_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (month_key, user_id) DO UPDATE SET
            total_points = EXCLUDED.total_points,
            final_rank = EXCLUDED.final_rank,
            archived_at = EXCLUDED.archived_at
        `,
        [monthKey, row.user_id, row.username, row.country, row.points, rank, nowIso]
      );
      archived.push({
        userId: row.user_id,
        username: row.username,
        country: row.country,
        totalPoints: row.points,
        finalRank: rank,
      });

      if (rank === 1 || rank === 2) {
        const tier = rank === 1 ? 'VIP' : 'Standard';
        const series = await selectEligibleSeriesForWinner(tx, row.country, nowIso);
        await tx.execute(
          `
            INSERT INTO monthly_rewards (
              month_key, user_id, final_rank, reward_tier, winner_country,
              eligible_series, series_country, match_venue, status, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending_verification', $9)
            ON CONFLICT (month_key, final_rank) DO NOTHING
          `,
          [
            monthKey,
            row.user_id,
            rank,
            tier,
            row.country,
            series.seriesName,
            series.country,
            series.venueCity,
            nowIso,
          ]
        );
        rewards.push({
          monthKey,
          userId: row.user_id,
          username: row.username,
          finalRank: rank,
          rewardTier: tier,
          eligibleSeries: series.seriesName,
          seriesCountry: series.country,
          matchVenue: series.venueCity,
          status: 'pending_verification',
        });
      }
    }

    await tx.execute(
      "UPDATE monthly_competitions SET status = 'closed', closed_at = $1 WHERE month_key = $2",
      [nowIso, monthKey]
    );

    const nextKey = options.nextMonthKey || nextMonthKey(monthKey);
    await tx.execute(
      "INSERT INTO monthly_competitions (month_key, status) VALUES ($1, 'active') ON CONFLICT (month_key) DO NOTHING",
      [nextKey]
    );

    return {
      alreadyClosed: false,
      monthKey,
      nextMonthKey: nextKey,
      archivedCount: archived.length,
      rewards,
    };
  });
}

async function ensureMonthlyRollover(db, now = new Date()) {
  const currentKey = getCurrentMonthKey(now);
  const expired = await db.query(
    "SELECT month_key FROM monthly_competitions WHERE status = 'active' AND month_key < $1 ORDER BY month_key ASC",
    [currentKey]
  );

  const closed = [];
  for (const row of expired) {
    closed.push(await closeMonth(db, row.month_key, { nextMonthKey: currentKey }));
  }

  await db.execute(
    "INSERT INTO monthly_competitions (month_key, status) VALUES ($1, 'active') ON CONFLICT (month_key) DO NOTHING",
    [currentKey]
  );

  return { currentMonthKey: currentKey, closedMonths: closed };
}

async function evaluateMatchPredictions(db, matchId) {
  const matchRow = await db.queryOne('SELECT * FROM matches WHERE id = $1', [matchId]);
  if (!matchRow) {
    throw new Error(`Match ${matchId} not found`);
  }
  const match = rowToMatch(matchRow);
  if (match.status !== 'completed') {
    throw new Error(`Match ${matchId} is ${match.status}; only completed matches can be evaluated`);
  }

  const rules = await getScoringRules(db);
  const pendingPredictions = await db.query(
    "SELECT * FROM predictions WHERE match_id = $1 AND status = 'pending'",
    [matchId]
  );

  const nowIso = new Date().toISOString();
  const activeMonth = await getActiveMonthKey(db);

  return db.transaction(async (tx) => {
    const results = [];
    for (const pred of pendingPredictions) {
      const { points, breakdown } = scorePrediction(pred, match, rules);
      const compRow = await tx.queryOne(
        'SELECT status FROM monthly_competitions WHERE month_key = $1',
        [pred.month_key]
      );
      const targetMonth =
        compRow && compRow.status === 'active' ? pred.month_key : activeMonth;

      await tx.execute(
        `
          UPDATE predictions
          SET points_awarded = $1, scoring_breakdown = $2, status = 'evaluated', evaluated_at = $3, month_key = $4
          WHERE id = $5
        `,
        [points, breakdown, nowIso, targetMonth, pred.id]
      );
      await tx.execute('UPDATE users SET total_points = total_points + $1 WHERE id = $2', [
        points,
        pred.user_id,
      ]);
      await tx.execute(
        `
          INSERT INTO monthly_user_points (month_key, user_id, points, predictions_count, updated_at)
          VALUES ($1, $2, $3, 1, $4)
          ON CONFLICT (month_key, user_id) DO UPDATE SET
            points = monthly_user_points.points + EXCLUDED.points,
            predictions_count = monthly_user_points.predictions_count + 1,
            updated_at = EXCLUDED.updated_at
        `,
        [targetMonth, pred.user_id, points, nowIso]
      );

      results.push({
        predictionId: pred.id,
        userId: pred.user_id,
        predictionType: pred.prediction_type,
        pointsAwarded: points,
        breakdown,
      });
    }

    await tx.execute('UPDATE matches SET evaluated = TRUE, evaluated_at = $1 WHERE id = $2', [
      nowIso,
      matchId,
    ]);

    return {
      matchId,
      evaluatedCount: results.length,
      results,
    };
  });
}

module.exports = {
  getScoringRules,
  updateScoringRules,
  scorePrediction,
  evaluateMatchPredictions,
  ensureMonthlyRollover,
  closeMonth,
  selectEligibleSeriesForWinner,
  getActiveMonthKey,
};
