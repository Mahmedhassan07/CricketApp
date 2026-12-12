const { rowToMatch, upsertMatch } = require('./db');
const { toCricApiFormat } = require('./mockData');
const { evaluateMatchPredictions } = require('./scoringService');

const BASE_URL = 'https://api.cricapi.com/v1';

function createCricApiService({ db, apiKey, useMockApi = true, fetchImpl = fetch }) {
  const cache = new Map();

  function getCached(key, ttlMs) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > ttlMs) {
      cache.delete(key);
      return null;
    }
    return entry.value;
  }

  function setCached(key, value) {
    cache.set(key, { value, timestamp: Date.now() });
  }

  async function fetchFromCricAPI(endpoint, params = {}, ttlMs = 60_000) {
    const cacheKey = `${endpoint}?${new URLSearchParams(params).toString()}`;
    const cached = getCached(cacheKey, ttlMs);
    if (cached) {
      return cached;
    }

    if (useMockApi || !apiKey || apiKey === 'your_cricapi_key_here') {
      const mockPayload = buildMockCricApiResponse(endpoint, params);
      setCached(cacheKey, mockPayload);
      return mockPayload;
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
      setCached(cacheKey, result);
    }
    return result;
  }

  function buildMockCricApiResponse(endpoint, params) {
    const rows = db.prepare('SELECT * FROM matches ORDER BY start_time ASC').all();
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

  async function getNormalizedMatches() {
    if (!useMockApi && apiKey && apiKey !== 'your_cricapi_key_here') {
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
        for (const raw of combined) {
          if (!raw || !raw.id || seen.has(raw.id)) continue;
          seen.add(raw.id);
          const normalized = normalizeCricApiMatch(raw);
          const existing = db.prepare('SELECT status, evaluated FROM matches WHERE id = ?').get(normalized.id);
          upsertMatch(db, normalized);
          if (normalized.status === 'completed' && (!existing || !existing.evaluated)) {
            evaluateMatchPredictions(db, normalized.id);
          }
        }
      } catch (err) {
        console.warn('CricAPI live sync failed, serving cached DB matches:', err.message);
      }
    }

    const rows = db.prepare('SELECT * FROM matches ORDER BY start_time ASC').all();
    return rows.map(rowToMatch);
  }

  async function getNormalizedMatchById(id) {
    const row = db.prepare('SELECT * FROM matches WHERE id = ?').get(id);
    if (row) return rowToMatch(row);
    const all = await getNormalizedMatches();
    return all.find((m) => m.id === id) || null;
  }

  return {
    fetchFromCricAPI,
    getNormalizedMatches,
    getNormalizedMatchById,
    isMockMode: () => useMockApi || !apiKey || apiKey === 'your_cricapi_key_here',
  };
}

module.exports = { createCricApiService };
