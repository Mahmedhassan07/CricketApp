const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { initDatabase } = require('../db');
const { createApp } = require('../app');
const { ensureMonthlyRollover } = require('../scoringService');
const { createCricApiService } = require('../cricApiService');

async function startTestServer(options = {}) {
  const db = await initDatabase(':memory:', {
    seedMockMatches: true,
    seedDemoData: options.seedDemoData ?? true,
  });
  const app = createApp({
    db,
    config: {
      jwtSecret: 'test_secret_123',
      useMockApi: true,
    },
  });
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(path, { method = 'GET', body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, data: json };
  }

  return { db, server, request };
}

describe('Wicketly Backend MVP', () => {
  let ctx;

  beforeEach(async () => {
    ctx = await startTestServer();
  });

  afterEach(async () => {
    await new Promise((resolve) => ctx.server.close(resolve));
    await ctx.db.close();
  });

  it('registers a user, hashes password securely, logs in, and loads profile', async () => {
    const reg = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'RohanCricket',
        email: 'rohan@example.com',
        mobileNumber: '+91-9988776655',
        country: 'India',
        password: 'Password123',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    assert.equal(reg.data.user.username, 'RohanCricket');
    assert.equal(reg.data.user.country, 'India');
    assert.equal(reg.data.user.password_hash, undefined);

    // Duplicate email rejected
    const dup = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'Rohan2',
        email: 'rohan@example.com',
        mobileNumber: '+91-9988776655',
        country: 'India',
        password: 'Password123',
      },
    });
    assert.equal(dup.status, 409);

    // Login works
    const login = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'rohan@example.com', password: 'Password123' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);

    // Profile returns user stats
    const profile = await ctx.request('/api/profile', { token: login.data.token });
    assert.equal(profile.status, 200);
    assert.equal(profile.data.user.email, 'rohan@example.com');
    assert.equal(profile.data.user.totalPoints, 0);
  });

  it('enforces prediction timing, duplicate prevention, partial scoring, and leaderboard updates', async () => {
    const reg = await ctx.request('/api/auth/register', {
      method: 'POST',
      body: {
        username: 'PredictorOne',
        email: 'pred1@example.com',
        mobileNumber: '+61-400000001',
        country: 'Australia',
        password: 'Secret123',
      },
    });
    const userToken = reg.data.token;

    // Login as seeded admin
    const adminLogin = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@wicketly.app', password: 'Admin123!' },
    });
    assert.equal(adminLogin.status, 200);
    const adminToken = adminLogin.data.token;

    // Reject predictions on live match
    const liveAttempt = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'ind-pak-t20wc',
        predictionType: 'winner',
        predictedValue: 'ind',
      },
    });
    assert.equal(liveAttempt.status, 403);

    // Submit all 4 prediction types on upcoming match aus-eng-odi1
    const p1 = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'aus-eng-odi1',
        predictionType: 'winner',
        predictedValue: 'aus',
      },
    });
    assert.equal(p1.status, 201);

    // Duplicate same type blocked
    const dupP1 = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'aus-eng-odi1',
        predictionType: 'winner',
        predictedValue: 'eng',
      },
    });
    assert.equal(dupP1.status, 409);

    // Editing blocked
    const editAttempt = await ctx.request(`/api/predictions/${p1.data.prediction.id}`, {
      method: 'PUT',
      token: userToken,
      body: { predictedValue: 'eng' },
    });
    assert.equal(editAttempt.status, 403);

    // Team score prediction (predict 277 vs simulated 282 -> diff 5 -> partial points)
    const p2 = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'aus-eng-odi1',
        predictionType: 'team_score',
        predictedValue: '277',
        targetTeamId: 'aus',
      },
    });
    assert.equal(p2.status, 201);

    // Player runs prediction (Travis Head actual 75 vs predicted 70 -> diff 5)
    const p3 = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'aus-eng-odi1',
        predictionType: 'player_runs',
        predictedValue: '70',
        targetPlayerName: 'Travis Head',
      },
    });
    assert.equal(p3.status, 201);

    // Top bowler prediction (Jofra Archer with 4 wickets)
    const p4 = await ctx.request('/api/predictions', {
      method: 'POST',
      token: userToken,
      body: {
        matchId: 'aus-eng-odi1',
        predictionType: 'top_bowler',
        predictedValue: 'Jofra Archer',
      },
    });
    assert.equal(p4.status, 201);

    // Complete match & evaluate predictions
    const completeRes = await ctx.request('/api/admin/matches/aus-eng-odi1/complete', {
      method: 'POST',
      token: adminToken,
      body: {
        winningTeamId: 'aus',
        team1Runs: 282,
        team2Runs: 265,
        playerRuns: { 'Travis Head': 75 },
        topBowlerName: 'Jofra Archer',
      },
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.data.evaluation.evaluatedCount, 4);

    // Verify user profile updated with partial + full points
    const profileRes = await ctx.request('/api/profile', { token: userToken });
    assert.equal(profileRes.status, 200);
    assert.ok(profileRes.data.user.totalPoints > 100);
    assert.equal(profileRes.data.predictionHistory.length, 4);
    assert.ok(profileRes.data.monthlyRank >= 1);
  });

  it('closes monthly competition, archives rankings, generates country-matched rewards, and allows admin fulfillment', async () => {
    const adminLogin = await ctx.request('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@wicketly.app', password: 'Admin123!' },
    });
    const adminToken = adminLogin.data.token;

    // Close active month
    const closeRes = await ctx.request('/api/admin/leaderboard/close-month', {
      method: 'POST',
      token: adminToken,
      body: {},
    });
    assert.equal(closeRes.status, 200);
    assert.equal(closeRes.data.alreadyClosed, false);
    assert.equal(closeRes.data.rewards.length, 2);
    assert.equal(closeRes.data.rewards[0].rewardTier, 'VIP');
    assert.equal(closeRes.data.rewards[0].seriesCountry, 'India'); // AaravSharma is in India
    assert.equal(closeRes.data.rewards[1].rewardTier, 'Standard');
    assert.equal(closeRes.data.rewards[1].seriesCountry, 'Australia'); // LiamAussie is in Australia

    // Archived month leaderboard shows archived standings & rewards
    const closedMonth = closeRes.data.monthKey;
    const archivedLb = await ctx.request(`/api/leaderboard?month=${closedMonth}`);
    assert.equal(archivedLb.status, 200);
    assert.equal(archivedLb.data.status, 'closed');
    assert.ok(archivedLb.data.entries.length >= 2);
    assert.equal(archivedLb.data.rewards.length, 2);

    // Next month starts fresh
    const nextLb = await ctx.request(`/api/leaderboard?month=${closeRes.data.nextMonthKey}`);
    assert.equal(nextLb.status, 200);
    assert.equal(nextLb.data.status, 'active');
    assert.equal(nextLb.data.entries.length, 0);

    // Admin verifies and arranges ticket delivery for Rank 1 reward
    const adminRewards = await ctx.request('/api/admin/rewards', { token: adminToken });
    assert.equal(adminRewards.status, 200);
    const vipReward = adminRewards.data.rewards.find((r) => r.finalRank === 1);
    assert.ok(vipReward);

    const patchRes = await ctx.request(`/api/admin/rewards/${vipReward.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        status: 'delivery_arranged',
        deliveryReference: 'VIP-BOX-2027-001',
        fulfillmentNotes: 'Verified winner ID; courier dispatch scheduled.',
      },
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.data.reward.status, 'delivery_arranged');
    assert.equal(patchRes.data.reward.deliveryReference, 'VIP-BOX-2027-001');
  });

  it('auto-rolls over expired months and serves mock CricAPI endpoints', async () => {
    // Insert a past active month with points
    await ctx.db.execute("INSERT INTO monthly_competitions (month_key, status) VALUES ('2025-01', 'active')");
    const user = await ctx.db.queryOne("SELECT id FROM users WHERE email = 'aarav@wicketly.app'");
    await ctx.db.execute(
      "INSERT INTO monthly_user_points (month_key, user_id, points, predictions_count, updated_at) VALUES ('2025-01', $1, 200, 4, $2)",
      [user.id, '2025-01-15T00:00:00Z']
    );

    const rollover = await ensureMonthlyRollover(ctx.db, new Date('2026-12-12T00:00:00Z'));
    assert.equal(rollover.closedMonths.length, 1);
    assert.equal(rollover.closedMonths[0].monthKey, '2025-01');

    const mockMatches = await ctx.request('/api/currentMatches');
    assert.equal(mockMatches.status, 200);
    assert.equal(mockMatches.data.info.mock, true);
    assert.ok(mockMatches.data.data.length >= 2);
  });

  it('activates cooldown on CricAPI failure responses and resumes after cooldown expires', async () => {
    let nowMs = 1_000_000;
    let fetchCalls = 0;
    let shouldFail = true;

    const cricApi = createCricApiService({
      db: ctx.db,
      apiKey: 'test-live-key',
      useMockApi: false,
      nowFn: () => nowMs,
      fetchImpl: async () => {
        fetchCalls += 1;
        if (shouldFail) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ status: 'failure', reason: 'Blocked for 15 minutes' }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({ status: 'success', data: [] }),
        };
      },
    });

    const first = await cricApi.fetchFromCricAPI('currentMatches', { offset: 0 });
    assert.equal(first.data.status, 'failure');
    assert.equal(fetchCalls, 1);

    // Subsequent call within 15 minutes reuses cooldown without hitting CricAPI again
    nowMs += 5 * 60_000;
    const second = await cricApi.fetchFromCricAPI('matches', { offset: 0 });
    assert.equal(second.data.status, 'failure');
    assert.equal(fetchCalls, 1);

    // After 15 minutes pass, CricAPI is called again and clears cooldown on success
    nowMs += 11 * 60_000;
    shouldFail = false;
    const third = await cricApi.fetchFromCricAPI('currentMatches', { offset: 0 });
    assert.equal(third.data.status, 'success');
    assert.equal(fetchCalls, 2);
  });
});
