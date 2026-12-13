const { rowToMatch, upsertMatch, upsertMatches } = require('./db');
const { toCricApiFormat } = require('./mockData');
const { evaluateMatchPredictions } = require('./scoringService');

const BASE_URL = 'https://api.cricapi.com/v1';
const DEFAULT_FAILURE_COOLDOWN_MS = 60_000;
const DEFAULT_BLOCK_COOLDOWN_MS = 15 * 60_000;

function resolveFailureCooldownMs(reason, defaultFailureMs, defaultBlockMs) {
  const text = String(reason || '').toLowerCase();
  const minuteMatch = text.match(/blocked\s+for\s+(\d+)\s*minute/);
  if (minuteMatch) {
    return Number(minuteMatch[1]) * 60_000;
  }
  if (text.includes('blocked')) {
    return defaultBlockMs;
  }
  return defaultFailureMs;
}

function createCricApiService({
  db,
  apiKey,
  useMockApi = true,
  fetchImpl = fetch,
  failureCooldownMs = DEFAULT_FAILURE_COOLDOWN_MS,
  blockCooldownMs = DEFAULT_BLOCK_COOLDOWN_MS,
  nowFn = () => Date.now(),
}) {
  const cache = new Map();
  let cooldownUntil = 0;
  let cooldownResult = null;
  let inflightMatchesSync = null;
  let lastSyncedMatches = null;
  let lastSyncedAt = 0;

  const isMockMode = () => useMockApi || !apiKey || apiKey === 'your_cricapi_key_here';

  function getCached(key, ttlMs) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (nowFn() - entry.timestamp > ttlMs) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function setCached(key, value) {
    cache.set(key, { value, timestamp: nowFn() });
  }

  async function fetchFromCricAPI(endpoint, params = {}, ttlMs = 60_000) {
    const cacheKey = `${endpoint}?${new URLSearchParams(params).toString()}`;
    const cached = getCached(cacheKey, ttlMs);
    if (cached) {
      return cached;
    }

    if (isMockMode()) {
      const mockPayload = await buildMockCricApiResponse(endpoint, params);
      setCached(cacheKey, mockPayload);
      return mockPayload;
    }

    if (cooldownResult && nowFn() < cooldownUntil) {
      return cooldownResult;
    }

    const url = new URL(`${BASE_URL}/${endpoint}`);
    url.searchParams.set('apikey', apiKey);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }

    const response = await fetchImpl(url);
    const data = await response.json();
    const result = { status: response.status, data };
    if (response.ok && data && data.status !== 'failure') {
      cooldownUntil = 0;
      cooldownResult = null;
      setCached(cacheKey, result);
    } else {
      const waitMs = resolveFailureCooldownMs(
        data && data.reason,
        failureCooldownMs,
        blockCooldownMs
      );
      cooldownUntil = nowFn() + waitMs;
      cooldownResult = result;
      console.warn(
        `CricAPI cooldown active for ${Math.round(waitMs / 1000)}s: ${(data && data.reason) || `HTTP ${response.status}`}`
      );
    }
    return result;
  }

  async function buildMockCricApiResponse(endpoint, params) {
    const rows = await db.query('SELECT * FROM matches ORDER BY start_time ASC');
    const matches = rows.map(rowToMatch);

    if (endpoint === 'currentMatches') {
      const filtered = matches.filter((m) => m.status === 'live' || m.status === 'completed');
      return {
        status: 200,
        data: {
          status: 'success',
          data: filtered.map(toCricApiFormat),
          info: { mock: true },
        },
      };
    }

    if (endpoint === 'matches') {
      return {
        status: 200,
        data: {
          status: 'success',
          data: matches.map(toCricApiFormat),
          info: { mock: true },
        },
      };
    }

    if (endpoint === 'match_scorecard') {
      const match = matches.find((m) => m.id === params.id) || matches[0];
      return {
        status: 200,
        data: {
          status: 'success',
          data: match ? toCricApiFormat(match) : null,
          info: { mock: true },
        },
      };
    }

    if (endpoint === 'match_squad') {
      const match = matches.find((m) => m.id === params.id) || matches[0];
      return {
        status: 200,
        data: {
          status: 'success',
          data: match
            ? [
              {
                teamName: match.team1.name,
                shortname: match.team1.shortName,
                players: match.team1Squad.map((p) => ({ name: p.name, role: p.role })),
              },
              {
                teamName: match.team2.name,
                shortname: match.team2.shortName,
                players: match.team2Squad.map((p) => ({ name: p.name, role: p.role })),
              },
            ]
            : [],
          info: { mock: true },
        },
      };
    }

    return { status: 404, data: { status: 'failure', reason: 'Unknown endpoint' } };
  }

  function normalizeCricApiTeam(name, shortName) {
    const cleanName = name || 'Unknown';
    const code = (shortName || cleanName.slice(0, 3)).toUpperCase();
    const knownFlags = {
      IND: 'IN',
      PAK: 'PK',
      AUS: 'AU',
      ENG: 'GB-ENG',
      SA: 'ZA',
      NZ: 'NZ',
      SL: 'LK',
      BAN: 'BD',
      AFG: 'AF',
      USA: 'US',
      IRE: 'IE',
      ZIM: 'ZW',
    };
    return {
      id: code.toLowerCase(),
      name: cleanName,
      shortName: code,
      flagCode: knownFlags[code] || null,
      colorValue: code === 'WI' ? 0xFF7B1E3A : 0xFF15803D,
    };
  }

  function normalizeCricApiMatch(raw) {
    const team1Info = (raw.teamInfo && raw.teamInfo[0]) || {};
    const team2Info = (raw.teamInfo && raw.teamInfo[1]) || {};
    const team1Name = team1Info.name || (raw.teams && raw.teams[0]) || 'Team 1';
    const team2Name = team2Info.name || (raw.teams && raw.teams[1]) || 'Team 2';

    const team1 = normalizeCricApiTeam(team1Name, team1Info.shortname);
    const team2 = normalizeCricApiTeam(team2Name, team2Info.shortname);

    const status = raw.matchEnded
      ? 'completed'
      : raw.matchStarted
        ? 'live'
        : 'upcoming';

    const rawFormat = String(raw.matchType || 't20').toLowerCase();
    const format = rawFormat === 'odi' ? 'odi' : rawFormat === 'test' ? 'test' : 't20';

    const innings = (raw.score || []).map((s) => {
      const battingName = String(s.inning || '').toLowerCase();
      const battingTeam = battingName.includes(team2.name.toLowerCase()) ? team2 : team1;
      const oversStr = String(s.o || 0);
      const [whole, part] = oversStr.split('.');
      const balls = (Number(whole) || 0) * 6 + (Number(part) || 0);
      return {
        battingTeam,
        runs: Number(s.r || 0),
        wickets: Number(s.w || 0),
        balls,
        batting: [],
        bowling: [],
        extras: { byes: 0, legByes: 0, wides: 0, noBalls: 0 },
        yetToBat: [],
        overs: [],
        partnership: null,
      };
    });

    const startTime = raw.dateTimeGMT
      ? new Date(raw.dateTimeGMT.endsWith('Z') ? raw.dateTimeGMT : `${raw.dateTimeGMT}Z`).toISOString()
      : new Date().toISOString();

    return {
      id: String(raw.id),
      series: raw.series || raw.name || 'International Cricket',
      stage: raw.matchType ? String(raw.matchType).toUpperCase() : 'Match',
      format,
      status,
      startTime,
      venue: raw.venue || 'TBD',
      country: null,
      team1,
      team2,
      toss: status === 'live' ? raw.status : null,
      result: status === 'completed' ? raw.status : null,
      winningTeamId: null,
      umpires: [],
      innings,
      team1Squad: [],
      team2Squad: [],
    };
  }

  const toBalls = (overs) => {
    const [whole, part] = String(overs || 0).split('.');
    return Number(whole) * 6 + Number(part || 0);
  };

  const toRole = (role) => {
    const r = String(role || '').toLowerCase();
    if (r.includes('wk') || r.includes('keeper')) return 'wicketKeeper';
    if (r.replace(/[\s-]/g, '').includes('allrounder')) return 'allRounder';
    return r.includes('bowler') ? 'bowler' : 'batter';
  };

  async function addDetails(match) {
    const [card, squad] = await Promise.all([
      fetchFromCricAPI('match_scorecard', { id: match.id }, 60_000),
      fetchFromCricAPI('match_squad', { id: match.id }, 300_000),
    ]);

    const data = card.data && card.data.data;
    if (data && data.scorecard) {
      match.innings = (data.score || []).map((s, i) => {
        const detail = data.scorecard[i] || {};
        const label = String(s.inning || '').toLowerCase();
        return {
          battingTeam: label.startsWith(match.team2.name.toLowerCase()) ? match.team2 : match.team1,
          runs: Number(s.r || 0),
          wickets: Number(s.w || 0),
          balls: toBalls(s.o),
          batting: (detail.batting || []).map((b) => ({
            playerName: b.batsman?.name || 'Unknown',
            runs: Number(b.r || 0),
            balls: Number(b.b || 0),
            fours: Number(b['4s'] || 0),
            sixes: Number(b['6s'] || 0),
            dismissal: b['dismissal-text'] === 'not out' ? null : b['dismissal-text'] || null,
          })),
          bowling: (detail.bowling || []).map((b) => ({
            playerName: b.bowler?.name || 'Unknown',
            balls: toBalls(b.o),
            runs: Number(b.r || 0),
            wickets: Number(b.w || 0),
            maidens: Number(b.m || 0),
          })),
        };
      });
    }

    for (const entry of (squad.data && squad.data.data) || []) {
      const players = (entry.players || []).map((p) => ({ name: p.name, role: toRole(p.role) }));
      const teamName = String(entry.teamName || '').toLowerCase();
      if (teamName === match.team1.name.toLowerCase()) match.team1Squad = players;
      if (teamName === match.team2.name.toLowerCase()) match.team2Squad = players;
    }
  }

  async function getNormalizedMatches() {
    if (!isMockMode() && lastSyncedMatches && nowFn() - lastSyncedAt < 60_000) {
      return lastSyncedMatches;
    }
    if (inflightMatchesSync) {
      return inflightMatchesSync;
    }

    inflightMatchesSync = (async () => {
      if (!isMockMode()) {
        try {
          const [currentRes, upcomingRes] = await Promise.all([
            fetchFromCricAPI('currentMatches', { offset: 0 }, 60_000),
            fetchFromCricAPI('matches', { offset: 0 }, 300_000),
          ]);
          const combined = [
            ...((currentRes.data && currentRes.data.data) || []),
            ...((upcomingRes.data && upcomingRes.data.data) || []),
          ];
          const seen = new Set();
          const normalizedMatches = [];
          for (const raw of combined) {
            if (!raw || !raw.id || seen.has(raw.id)) continue;
            seen.add(raw.id);
            normalizedMatches.push(normalizeCricApiMatch(raw));
          }

          if (normalizedMatches.length > 0) {
            await upsertMatches(db, normalizedMatches);

            const pendingRows = await db.query(
              "SELECT DISTINCT match_id FROM predictions WHERE status = 'pending'"
            );
            const pendingIds = new Set(pendingRows.map((r) => r.match_id));

            for (const normalized of normalizedMatches) {
              if (normalized.status === 'completed' && pendingIds.has(normalized.id)) {
                await addDetails(normalized);
                if (!normalized.innings.some((i) => i.batting.length)) continue;
                await upsertMatch(db, normalized);
                await evaluateMatchPredictions(db, normalized.id);
              }
            }
          }
        } catch (err) {
          console.warn('CricAPI live sync failed, serving cached DB matches:', err.message);
        }
      }

      try {
        const rows = await db.query('SELECT * FROM matches ORDER BY start_time ASC');
        const matches = rows.map(rowToMatch);
        lastSyncedMatches = matches;
        lastSyncedAt = nowFn();
        return matches;
      } catch (err) {
        if (lastSyncedMatches) {
          console.warn('DB match read failed, serving last synced matches:', err.message);
          return lastSyncedMatches;
        }
        throw err;
      }
    })();

    try {
      return await inflightMatchesSync;
    } finally {
      inflightMatchesSync = null;
    }
  }

  async function getNormalizedMatchById(id) {
    const find = () => db.queryOne('SELECT * FROM matches WHERE id = $1', [id]);
    let row = await find();
    if (!row) {
      await getNormalizedMatches();
      row = await find();
    }
    if (!row) return null;

    const match = rowToMatch(row);
    if (!isMockMode()) {
      try {
        await addDetails(match);
        await upsertMatch(db, match);
      } catch (err) {
        console.warn('CricAPI details failed:', err.message);
      }
    }
    return match;
  }
  return {
    fetchFromCricAPI,
    getNormalizedMatches,
    getNormalizedMatchById,
    isMockMode,
  };
}

module.exports = { createCricApiService };
