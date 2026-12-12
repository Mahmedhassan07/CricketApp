const express = require('express');
const cors = require('cors');
const {
  createAuthMiddleware,
  hashPassword,
  signToken,
  verifyPassword,
} = require('./auth');
const { rowToMatch, upsertMatch } = require('./db');
const { createCricApiService } = require('./cricApiService');
const { buildSimulatedResultForMatch } = require('./mockData');
const {
  closeMonth,
  ensureMonthlyRollover,
  evaluateMatchPredictions,
  getActiveMonthKey,
  getScoringRules,
  updateScoringRules,
} = require('./scoringService');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_PREDICTION_TYPES = new Set([
  'winner',
  'team_score',
  'player_runs',
  'top_bowler',
]);
const VALID_REWARD_STATUSES = new Set([
  'pending_verification',
  'verified',
  'delivery_arranged',
  'delivered',
  'cancelled',
]);

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    mobileNumber: row.mobile_number,
    country: row.country,
    role: row.role,
    totalPoints: row.total_points,
    createdAt: row.created_at,
  };
}

function createApp({ db, config = {} }) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const jwtSecret = config.jwtSecret || 'wicketly_dev_secret_change_me';
  const useMockApi = config.useMockApi !== false;
  const cricApi = createCricApiService({
    db,
    apiKey: config.cricApiKey,
    useMockApi,
    fetchImpl: config.fetchImpl,
  });

  const { requireAuth, optionalAuth, requireAdmin } = createAuthMiddleware(db, jwtSecret);

  function getActiveRankings(monthKey) {
    const rows = db
      .prepare(`
        SELECT
          u.id AS user_id,
          u.username,
          u.country,
          COALESCE(mup.points, 0) AS points,
          COALESCE(mup.predictions_count, 0) AS predictions_count
        FROM users u
        LEFT JOIN monthly_user_points mup
          ON mup.user_id = u.id AND mup.month_key = ?
        WHERE COALESCE(mup.points, 0) > 0 OR COALESCE(mup.predictions_count, 0) > 0
        ORDER BY points DESC, predictions_count DESC, u.id ASC
      `)
      .all(monthKey);

    return rows.map((r, idx) => ({
      rank: idx + 1,
      userId: r.user_id,
      username: r.username,
      country: r.country,
      points: r.points,
      predictionsCount: r.predictions_count,
    }));
  }

  // -------------------------------------------------------------------------
  // Health & existing CricAPI routes
  // -------------------------------------------------------------------------

  app.get('/', (_req, res) => {
    res.send('Wicketly API is running!');
  });

  app.get('/api/health', (_req, res) => {
    const rollover = ensureMonthlyRollover(db);
    res.json({
      ok: true,
      mode: cricApi.isMockMode() ? 'mock' : 'live',
      activeMonth: rollover.currentMonthKey,
    });
  });

  app.get('/api/currentMatches', async (req, res) => {
    try {
      const result = await cricApi.fetchFromCricAPI(
        'currentMatches',
        { offset: req.query.offset || '0' },
        60_000
      );
      res.status(result.status).json(result.data);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch current matches' });
    }
  });

  app.get('/api/matches', async (req, res) => {
    try {
      const result = await cricApi.fetchFromCricAPI(
        'matches',
        { offset: req.query.offset || '0' },
        300_000
      );
      res.status(result.status).json(result.data);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch matches' });
    }
  });

  app.get('/api/match_scorecard', async (req, res) => {
    try {
      const result = await cricApi.fetchFromCricAPI(
        'match_scorecard',
        { id: req.query.id },
        60_000
      );
      res.status(result.status).json(result.data);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch scorecard' });
    }
  });

  app.get('/api/match_squad', async (req, res) => {
    try {
      const result = await cricApi.fetchFromCricAPI(
        'match_squad',
        { id: req.query.id },
        300_000
      );
      res.status(result.status).json(result.data);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch squad' });
    }
  });

  // -------------------------------------------------------------------------
  // Auth & Profile
  // -------------------------------------------------------------------------

  app.post('/api/auth/register', (req, res) => {
    const { username, email, mobileNumber, country, password } = req.body || {};

    const cleanUsername = String(username || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanMobile = String(mobileNumber || '').trim();
    const cleanCountry = String(country || '').trim();
    const rawPassword = String(password || '');

    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters' });
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (cleanMobile.length < 6) {
      return res.status(400).json({ error: 'Please provide a valid mobile number' });
    }
    if (!cleanCountry) {
      return res.status(400).json({ error: 'Country is required' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = db
      .prepare('SELECT id, email, username FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(cleanEmail, cleanUsername.toLowerCase());
    if (existing) {
      const field = existing.email.toLowerCase() === cleanEmail ? 'Email' : 'Username';
      return res.status(409).json({ error: `${field} is already registered` });
    }

    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(rawPassword);

    const result = db
      .prepare(`
        INSERT INTO users (username, email, mobile_number, country, password_hash, role, total_points, created_at)
        VALUES (?, ?, ?, ?, ?, 'user', 0, ?)
      `)
      .run(cleanUsername, cleanEmail, cleanMobile, cleanCountry, passwordHash, nowIso);

    const userId = Number(result.lastInsertRowid);
    const activeMonth = getActiveMonthKey(db);
    db.prepare(`
      INSERT OR IGNORE INTO monthly_user_points (month_key, user_id, points, predictions_count, updated_at)
      VALUES (?, ?, 0, 0, ?)
    `).run(activeMonth, userId, nowIso);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const token = signToken({ userId: user.id, role: user.role }, jwtSecret);

    return res.status(201).json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail || !rawPassword) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ?')
      .get(cleanEmail);
    if (!user || !verifyPassword(rawPassword, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken({ userId: user.id, role: user.role }, jwtSecret);
    return res.json({
      token,
      user: sanitizeUser(user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: sanitizeUser(req.user) });
  });

  app.get('/api/profile', requireAuth, (req, res) => {
    const rollover = ensureMonthlyRollover(db);
    const activeMonth = rollover.currentMonthKey;

    const rankings = getActiveRankings(activeMonth);
    const myRankRow = rankings.find((r) => r.userId === req.user.id);
    const monthlyRow = db
      .prepare('SELECT points, predictions_count FROM monthly_user_points WHERE month_key = ? AND user_id = ?')
      .get(activeMonth, req.user.id);

    const predictions = db
      .prepare(`
        SELECT
          p.*,
          m.series,
          m.stage,
          m.status AS match_status,
          m.result AS match_result,
          m.team1_json,
          m.team2_json
        FROM predictions p
        JOIN matches m ON m.id = p.match_id
        WHERE p.user_id = ?
        ORDER BY p.created_at DESC
      `)
      .all(req.user.id)
      .map((row) => formatPredictionRow(row));

    const rewards = db
      .prepare(`
        SELECT * FROM monthly_rewards
        WHERE user_id = ?
        ORDER BY month_key DESC, final_rank ASC
      `)
      .all(req.user.id)
      .map(formatRewardRow);

    res.json({
      user: sanitizeUser(req.user),
      activeMonth,
      monthlyPoints: monthlyRow ? monthlyRow.points : 0,
      monthlyRank: myRankRow ? myRankRow.rank : null,
      predictionHistory: predictions,
      rewards,
    });
  });

  // -------------------------------------------------------------------------
  // Normalized Matches & Scoring Rules
  // -------------------------------------------------------------------------

  app.get('/api/scoring-rules', (_req, res) => {
    res.json({ rules: getScoringRules(db) });
  });

  app.get('/api/cricket/matches', async (_req, res) => {
    try {
      const matches = await cricApi.getNormalizedMatches();
      res.json({
        mode: cricApi.isMockMode() ? 'mock' : 'live',
        matches,
      });
    } catch (error) {
      res.status(500).json({ error: 'Failed to load cricket matches' });
    }
  });

  app.get('/api/cricket/matches/:id', async (req, res) => {
    try {
      const match = await cricApi.getNormalizedMatchById(req.params.id);
      if (!match) {
        return res.status(404).json({ error: 'Match not found' });
      }
      res.json({ match });
    } catch (error) {
      res.status(500).json({ error: 'Failed to load match details' });
    }
  });

  // -------------------------------------------------------------------------
  // Predictions
  // -------------------------------------------------------------------------

  app.get('/api/predictions/my', requireAuth, (req, res) => {
    const rows = db
      .prepare(`
        SELECT
          p.*,
          m.series,
          m.stage,
          m.status AS match_status,
          m.result AS match_result,
          m.team1_json,
          m.team2_json
        FROM predictions p
        JOIN matches m ON m.id = p.match_id
        WHERE p.user_id = ?
        ORDER BY p.created_at DESC
      `)
      .all(req.user.id);

    res.json({ predictions: rows.map(formatPredictionRow) });
  });

  app.get('/api/predictions/match/:matchId', requireAuth, (req, res) => {
    const rows = db
      .prepare(`
        SELECT
          p.*,
          m.series,
          m.stage,
          m.status AS match_status,
          m.result AS match_result,
          m.team1_json,
          m.team2_json
        FROM predictions p
        JOIN matches m ON m.id = p.match_id
        WHERE p.user_id = ? AND p.match_id = ?
        ORDER BY p.created_at ASC
      `)
      .all(req.user.id, req.params.matchId);

    res.json({ predictions: rows.map(formatPredictionRow) });
  });

  app.post('/api/predictions', requireAuth, (req, res) => {
    const rollover = ensureMonthlyRollover(db);
    const {
      matchId,
      predictionType,
      predictedValue,
      targetTeamId,
      targetPlayerName,
    } = req.body || {};

    if (!matchId || !VALID_PREDICTION_TYPES.has(predictionType)) {
      return res.status(400).json({ error: 'Valid matchId and predictionType are required' });
    }

    const matchRow = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!matchRow) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const match = rowToMatch(matchRow);

    const startMs = Date.parse(match.startTime);
    if (match.status !== 'upcoming' || (Number.isFinite(startMs) && Date.now() >= startMs)) {
      return res.status(403).json({
        error: 'Predictions are closed because this match has already started',
      });
    }

    const duplicate = db
      .prepare('SELECT id FROM predictions WHERE user_id = ? AND match_id = ? AND prediction_type = ?')
      .get(req.user.id, matchId, predictionType);
    if (duplicate) {
      return res.status(409).json({
        error: `You already submitted a ${predictionType} prediction for this match`,
      });
    }

    const cleanValue = String(predictedValue ?? '').trim();
    if (!cleanValue) {
      return res.status(400).json({ error: 'Predicted value is required' });
    }

    let resolvedTeamId = targetTeamId ? String(targetTeamId).trim() : null;
    let resolvedPlayerName = targetPlayerName ? String(targetPlayerName).trim() : null;

    if (predictionType === 'winner') {
      if (cleanValue !== match.team1.id && cleanValue !== match.team2.id) {
        return res.status(400).json({ error: 'Winner prediction must match one of the two teams' });
      }
      resolvedTeamId = cleanValue;
    } else if (predictionType === 'team_score') {
      const scoreNum = Number.parseInt(cleanValue, 10);
      if (!Number.isFinite(scoreNum) || scoreNum < 0 || scoreNum > 1000) {
        return res.status(400).json({ error: 'Team score must be between 0 and 1000' });
      }
      if (!resolvedTeamId || (resolvedTeamId !== match.team1.id && resolvedTeamId !== match.team2.id)) {
        return res.status(400).json({ error: 'Please select which team score you are predicting' });
      }
    } else if (predictionType === 'player_runs') {
      const runsNum = Number.parseInt(cleanValue, 10);
      if (!Number.isFinite(runsNum) || runsNum < 0 || runsNum > 500) {
        return res.status(400).json({ error: 'Player runs must be between 0 and 500' });
      }
      if (!resolvedPlayerName) {
        return res.status(400).json({ error: 'Please select a player' });
      }
    } else if (predictionType === 'top_bowler') {
      resolvedPlayerName = cleanValue;
    }

    const nowIso = new Date().toISOString();
    const activeMonth = rollover.currentMonthKey;

    const insertRes = db
      .prepare(`
        INSERT INTO predictions (
          user_id, match_id, prediction_type, predicted_value,
          target_team_id, target_player_name, status, month_key, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)
      `)
      .run(
        req.user.id,
        matchId,
        predictionType,
        cleanValue,
        resolvedTeamId,
        resolvedPlayerName,
        activeMonth,
        nowIso
      );

    db.prepare(`
      INSERT INTO monthly_user_points (month_key, user_id, points, predictions_count, updated_at)
      VALUES (?, ?, 0, 1, ?)
      ON CONFLICT(month_key, user_id) DO UPDATE SET
        predictions_count = monthly_user_points.predictions_count + 1,
        updated_at = excluded.updated_at
    `).run(activeMonth, req.user.id, nowIso);

    const created = db
      .prepare(`
        SELECT
          p.*,
          m.series,
          m.stage,
          m.status AS match_status,
          m.result AS match_result,
          m.team1_json,
          m.team2_json
        FROM predictions p
        JOIN matches m ON m.id = p.match_id
        WHERE p.id = ?
      `)
      .get(Number(insertRes.lastInsertRowid));

    return res.status(201).json({ prediction: formatPredictionRow(created) });
  });

  app.put('/api/predictions/:id', requireAuth, (_req, res) => {
    return res.status(403).json({
      error: 'Predictions cannot be edited once submitted for a match',
    });
  });

  // -------------------------------------------------------------------------
  // Leaderboard & Rewards
  // -------------------------------------------------------------------------

  app.get('/api/leaderboard', optionalAuth, (req, res) => {
    const rollover = ensureMonthlyRollover(db);
    const requestedMonth = req.query.month
      ? String(req.query.month).trim()
      : rollover.currentMonthKey;

    const months = db
      .prepare('SELECT month_key, status, closed_at FROM monthly_competitions ORDER BY month_key DESC')
      .all()
      .map((m) => ({
        monthKey: m.month_key,
        status: m.status,
        closedAt: m.closed_at,
      }));

    const comp = months.find((m) => m.monthKey === requestedMonth);
    if (!comp) {
      return res.json({
        monthKey: requestedMonth,
        status: 'active',
        entries: [],
        availableMonths: months,
        rewards: [],
      });
    }

    let entries = [];
    if (comp.status === 'closed') {
      entries = db
        .prepare(`
          SELECT final_rank AS rank, user_id, username, country, total_points AS points
          FROM monthly_leaderboard_archives
          WHERE month_key = ?
          ORDER BY final_rank ASC
        `)
        .all(requestedMonth)
        .map((r) => ({
          rank: r.rank,
          userId: r.user_id,
          username: r.username,
          country: r.country,
          points: r.points,
          predictionsCount: null,
        }));
    } else {
      entries = getActiveRankings(requestedMonth);
    }

    const rewards = db
      .prepare(`
        SELECT mr.*, u.username
        FROM monthly_rewards mr
        JOIN users u ON u.id = mr.user_id
        WHERE mr.month_key = ?
        ORDER BY mr.final_rank ASC
      `)
      .all(requestedMonth)
      .map(formatRewardRow);

    res.json({
      monthKey: requestedMonth,
      status: comp.status,
      closedAt: comp.closedAt,
      entries,
      availableMonths: months,
      rewards,
    });
  });

  app.get('/api/rewards/my', requireAuth, (req, res) => {
    const rewards = db
      .prepare(`
        SELECT mr.*, u.username
        FROM monthly_rewards mr
        JOIN users u ON u.id = mr.user_id
        WHERE mr.user_id = ?
        ORDER BY mr.month_key DESC, mr.final_rank ASC
      `)
      .all(req.user.id)
      .map(formatRewardRow);

    res.json({ rewards });
  });

  // -------------------------------------------------------------------------
  // Admin endpoints (Evaluation, Scoring Config, Month Close, Reward Fulfillment)
  // -------------------------------------------------------------------------

  app.put('/api/admin/scoring-rules', requireAuth, requireAdmin, (req, res) => {
    try {
      const updated = updateScoringRules(db, req.body);
      res.json({ rules: updated });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post('/api/admin/matches/:id/complete', requireAuth, requireAdmin, (req, res) => {
    const matchRow = db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id);
    if (!matchRow) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const existing = rowToMatch(matchRow);
    const simulated = buildSimulatedResultForMatch(existing, req.body || {});
    const updatedMatch = {
      ...existing,
      ...simulated,
    };
    upsertMatch(db, updatedMatch);
    const evaluation = evaluateMatchPredictions(db, updatedMatch.id);
    res.json({
      match: rowToMatch(db.prepare('SELECT * FROM matches WHERE id = ?').get(updatedMatch.id)),
      evaluation,
    });
  });

  app.post('/api/admin/matches/:id/evaluate', requireAuth, requireAdmin, (req, res) => {
    try {
      const evaluation = evaluateMatchPredictions(db, req.params.id);
      res.json({ evaluation });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.post('/api/admin/leaderboard/close-month', requireAuth, requireAdmin, (req, res) => {
    try {
      const targetMonth = (req.body && req.body.monthKey) || getActiveMonthKey(db);
      const outcome = closeMonth(db, targetMonth);
      res.json(outcome);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/api/admin/rewards', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare(`
        SELECT mr.*, u.username, u.email, u.mobile_number
        FROM monthly_rewards mr
        JOIN users u ON u.id = mr.user_id
        ORDER BY mr.month_key DESC, mr.final_rank ASC
      `)
      .all();

    res.json({ rewards: rows.map(formatRewardRow) });
  });

  app.patch('/api/admin/rewards/:id', requireAuth, requireAdmin, (req, res) => {
    const rewardId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM monthly_rewards WHERE id = ?').get(rewardId);
    if (!existing) {
      return res.status(404).json({ error: 'Reward record not found' });
    }

    const {
      status,
      eligibleSeries,
      seriesCountry,
      matchVenue,
      fulfillmentNotes,
      deliveryReference,
    } = req.body || {};

    if (status && !VALID_REWARD_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Invalid reward fulfillment status' });
    }

    const nextStatus = status || existing.status;
    const nowIso = new Date().toISOString();
    const verifiedBy =
      nextStatus !== 'pending_verification' ? req.user.username : existing.verified_by;
    const verifiedAt =
      nextStatus !== 'pending_verification' ? existing.verified_at || nowIso : existing.verified_at;

    db.prepare(`
      UPDATE monthly_rewards
      SET
        status = ?,
        eligible_series = ?,
        series_country = ?,
        match_venue = ?,
        fulfillment_notes = ?,
        delivery_reference = ?,
        verified_by = ?,
        verified_at = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      nextStatus,
      eligibleSeries || existing.eligible_series,
      seriesCountry || existing.series_country,
      matchVenue !== undefined ? matchVenue : existing.match_venue,
      fulfillmentNotes !== undefined ? fulfillmentNotes : existing.fulfillment_notes,
      deliveryReference !== undefined ? deliveryReference : existing.delivery_reference,
      verifiedBy,
      verifiedAt,
      nowIso,
      rewardId
    );

    const updated = db
      .prepare(`
        SELECT mr.*, u.username, u.email, u.mobile_number
        FROM monthly_rewards mr
        JOIN users u ON u.id = mr.user_id
        WHERE mr.id = ?
      `)
      .get(rewardId);

    res.json({ reward: formatRewardRow(updated) });
  });

  return app;
}

function formatPredictionRow(row) {
  const team1 = row.team1_json ? JSON.parse(row.team1_json) : null;
  const team2 = row.team2_json ? JSON.parse(row.team2_json) : null;
  return {
    id: row.id,
    userId: row.user_id,
    matchId: row.match_id,
    predictionType: row.prediction_type,
    predictedValue: row.predicted_value,
    targetTeamId: row.target_team_id,
    targetPlayerName: row.target_player_name,
    pointsAwarded: row.points_awarded,
    scoringBreakdown: row.scoring_breakdown,
    status: row.status,
    monthKey: row.month_key,
    createdAt: row.created_at,
    evaluatedAt: row.evaluated_at,
    matchTitle: team1 && team2 ? `${team1.shortName} v ${team2.shortName}` : row.match_id,
    series: row.series || null,
    stage: row.stage || null,
    matchStatus: row.match_status || null,
    matchResult: row.match_result || null,
  };
}

function formatRewardRow(row) {
  return {
    id: row.id,
    monthKey: row.month_key,
    userId: row.user_id,
    username: row.username || null,
    email: row.email || null,
    mobileNumber: row.mobile_number || null,
    finalRank: row.final_rank,
    rewardTier: row.reward_tier,
    winnerCountry: row.winner_country,
    eligibleSeries: row.eligible_series,
    seriesCountry: row.series_country,
    matchVenue: row.match_venue,
    status: row.status,
    fulfillmentNotes: row.fulfillment_notes,
    deliveryReference: row.delivery_reference,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    updatedAt: row.updated_at,
  };
}

module.exports = { createApp };
