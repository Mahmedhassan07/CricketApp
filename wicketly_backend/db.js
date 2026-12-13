const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');
const { attachDatabasePool } = require('@vercel/functions');
const { hashPassword } = require('./auth');
const { buildMockMatches, UPCOMING_SERIES_CATALOG } = require('./mockData');

const DEFAULT_SCORING_RULES = {
  winner: {
    exactPoints: 50,
  },
  team_score: {
    maxPoints: 50,
    exactBonus: 10,
    maxDiff: 50,
    minPartialPoints: 5,
  },
  player_runs: {
    maxPoints: 40,
    exactBonus: 10,
    maxDiff: 40,
    minPartialPoints: 4,
  },
  top_bowler: {
    top1Points: 50,
    top2Points: 35,
    top3Points: 20,
    perWicketFallback: 10,
  },
};

function getCurrentMonthKey(date = new Date()) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function parseJson(value, fallback = null) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return JSON.parse(value);
  return value;
}

function toIso(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function toDateOnly(value) {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function normalizeSqliteParams(params) {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (p instanceof Date) return p.toISOString();
    return p;
  });
}

function toSqliteSql(sql) {
  return sql.replace(/\$(\d+)/g, '?$1');
}

function createSqliteAdapter(sqliteDb) {
  function makeRunner(target) {
    return {
      isPostgres: false,
      async query(sql, params = []) {
        return target.prepare(toSqliteSql(sql)).all(...normalizeSqliteParams(params));
      },
      async queryOne(sql, params = []) {
        return target.prepare(toSqliteSql(sql)).get(...normalizeSqliteParams(params)) ?? null;
      },
      async execute(sql, params = []) {
        return target.prepare(toSqliteSql(sql)).run(...normalizeSqliteParams(params));
      },
    };
  }

  let txQueue = Promise.resolve();
  const base = makeRunner(sqliteDb);

  return {
    ...base,
    async transaction(fn) {
      const run = txQueue.then(async () => {
        sqliteDb.exec('BEGIN');
        try {
          const result = await fn(base);
          sqliteDb.exec('COMMIT');
          return result;
        } catch (err) {
          sqliteDb.exec('ROLLBACK');
          throw err;
        }
      });
      txQueue = run.catch(() => {});
      return run;
    },
    async close() {
      sqliteDb.close();
    },
  };
}

function createPostgresAdapter(pool) {
  function makeRunner(client) {
    return {
      isPostgres: true,
      async query(sql, params = []) {
        const res = await client.query(sql, params);
        return res.rows;
      },
      async queryOne(sql, params = []) {
        const res = await client.query(sql, params);
        return res.rows[0] ?? null;
      },
      async execute(sql, params = []) {
        return client.query(sql, params);
      },
    };
  }

  const base = makeRunner(pool);
  return {
    ...base,
    async transaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(makeRunner(client));
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

const SQLITE_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    mobile_number TEXT NOT NULL,
    country TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    total_points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    series TEXT NOT NULL,
    stage TEXT NOT NULL,
    format TEXT NOT NULL CHECK (format IN ('t20', 'odi', 'test')),
    status TEXT NOT NULL CHECK (status IN ('upcoming', 'live', 'completed')),
    start_time TEXT NOT NULL,
    venue TEXT NOT NULL,
    country TEXT,
    team1_json TEXT NOT NULL,
    team2_json TEXT NOT NULL,
    toss TEXT,
    result TEXT,
    winning_team_id TEXT,
    umpires_json TEXT NOT NULL DEFAULT '[]',
    innings_json TEXT NOT NULL DEFAULT '[]',
    team1_squad_json TEXT NOT NULL DEFAULT '[]',
    team2_squad_json TEXT NOT NULL DEFAULT '[]',
    evaluated INTEGER NOT NULL DEFAULT 0,
    evaluated_at TEXT,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    prediction_type TEXT NOT NULL CHECK (prediction_type IN ('winner', 'team_score', 'player_runs', 'top_bowler')),
    predicted_value TEXT NOT NULL,
    target_team_id TEXT,
    target_player_name TEXT,
    points_awarded INTEGER,
    scoring_breakdown TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'evaluated')),
    month_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    evaluated_at TEXT,
    UNIQUE(user_id, match_id, prediction_type)
  );

  CREATE TABLE IF NOT EXISTS scoring_rules (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    config_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS monthly_competitions (
    month_key TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed')),
    closed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS monthly_user_points (
    month_key TEXT NOT NULL REFERENCES monthly_competitions(month_key) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    points INTEGER NOT NULL DEFAULT 0,
    predictions_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (month_key, user_id)
  );

  CREATE TABLE IF NOT EXISTS monthly_leaderboard_archives (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month_key TEXT NOT NULL REFERENCES monthly_competitions(month_key) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    username TEXT NOT NULL,
    country TEXT NOT NULL,
    total_points INTEGER NOT NULL,
    final_rank INTEGER NOT NULL,
    archived_at TEXT NOT NULL,
    UNIQUE(month_key, user_id)
  );

  CREATE TABLE IF NOT EXISTS monthly_rewards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month_key TEXT NOT NULL REFERENCES monthly_competitions(month_key) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    final_rank INTEGER NOT NULL CHECK (final_rank IN (1, 2)),
    reward_tier TEXT NOT NULL CHECK (reward_tier IN ('VIP', 'Standard')),
    winner_country TEXT NOT NULL,
    eligible_series TEXT NOT NULL,
    series_country TEXT NOT NULL,
    match_venue TEXT,
    status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
      status IN ('pending_verification', 'verified', 'delivery_arranged', 'delivered', 'cancelled')
    ),
    fulfillment_notes TEXT,
    delivery_reference TEXT,
    verified_by TEXT,
    verified_at TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(month_key, final_rank)
  );

  CREATE TABLE IF NOT EXISTS upcoming_series (
    id TEXT PRIMARY KEY,
    series_name TEXT NOT NULL,
    country TEXT NOT NULL,
    region TEXT NOT NULL,
    start_date TEXT NOT NULL,
    venue_city TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_predictions_user ON predictions(user_id);
  CREATE INDEX IF NOT EXISTS idx_predictions_match ON predictions(match_id);
  CREATE INDEX IF NOT EXISTS idx_monthly_points_rank ON monthly_user_points(month_key, points DESC);
  CREATE INDEX IF NOT EXISTS idx_archives_month_rank ON monthly_leaderboard_archives(month_key, final_rank ASC);
`;

async function initDatabase(dbPath, options = {}) {
  const databaseUrl = options.databaseUrl !== undefined ? options.databaseUrl : process.env.DATABASE_URL;
  const usePostgres = Boolean(databaseUrl) && dbPath !== ':memory:';

  let db;
  if (usePostgres) {
    const pool = new Pool({
      connectionString: databaseUrl,
      connectionTimeoutMillis: 30_000,
      idleTimeoutMillis: 30_000,
      keepAlive: true,
    });
    attachDatabasePool(pool);
    pool.on('error', (err) => {
      console.warn('Postgres pool idle client error:', err.message);
    });
    db = createPostgresAdapter(pool);

    const existingSchema = await db.queryOne("SELECT to_regclass('public.users') AS reg");
    if (!existingSchema || !existingSchema.reg) {
      const migrationUrl = options.directUrl || process.env.DATABASE_URL_UNPOOLED || databaseUrl;
      const schemaSql = fs.readFileSync(path.join(__dirname, 'migrations', '001_initial_schema.sql'), 'utf8');
      const maxAttempts = 2;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const migrationPool = migrationUrl === databaseUrl
          ? pool
          : new Pool({ connectionString: migrationUrl, connectionTimeoutMillis: 30_000 });
        try {
          await migrationPool.query(schemaSql);
          break;
        } catch (err) {
          if (attempt === maxAttempts) throw err;
          await new Promise((r) => setTimeout(r, 1500));
        } finally {
          if (migrationPool !== pool) {
            await migrationPool.end().catch(() => {});
          }
        }
      }
    }
  } else {
    const resolvedPath = dbPath || path.join(__dirname, 'data', 'wicketly.db');
    if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    const sqliteDb = new DatabaseSync(resolvedPath);
    sqliteDb.exec('PRAGMA foreign_keys = ON;');
    if (resolvedPath !== ':memory:') {
      sqliteDb.exec('PRAGMA journal_mode = WAL;');
    }
    sqliteDb.exec(SQLITE_SCHEMA_SQL);
    db = createSqliteAdapter(sqliteDb);
  }

  const nowIso = new Date().toISOString();

  await db.execute(
    'INSERT INTO scoring_rules (id, config_json, updated_at) VALUES (1, $1, $2) ON CONFLICT (id) DO NOTHING',
    [JSON.stringify(DEFAULT_SCORING_RULES), nowIso]
  );

  if (UPCOMING_SERIES_CATALOG.length > 0) {
    const seriesParams = [];
    const seriesValues = UPCOMING_SERIES_CATALOG.map((s, idx) => {
      const base = idx * 6;
      seriesParams.push(s.id, s.seriesName, s.country, s.region, s.startDate, s.venueCity);
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
    }).join(', ');
    await db.execute(
      `
        INSERT INTO upcoming_series (id, series_name, country, region, start_date, venue_city)
        VALUES ${seriesValues}
        ON CONFLICT (id) DO UPDATE SET
          series_name = EXCLUDED.series_name,
          country = EXCLUDED.country,
          region = EXCLUDED.region,
          start_date = EXCLUDED.start_date,
          venue_city = EXCLUDED.venue_city
      `,
      seriesParams
    );
  }

  const currentMonth = getCurrentMonthKey();
  await db.execute(
    "INSERT INTO monthly_competitions (month_key, status) VALUES ($1, 'active') ON CONFLICT (month_key) DO NOTHING",
    [currentMonth]
  );

  if (options.seedMockMatches !== false) {
    await seedMatchesIfMissing(db, buildMockMatches());
  }

  if (options.seedDemoData) {
    await seedDemoUsersIfEmpty(db, currentMonth);
  }

  return db;
}

async function upsertMatches(db, matches) {
  if (!matches || matches.length === 0) return;

  const nowIso = new Date().toISOString();
  const colsPerRow = 20;
  const chunkSize = 25;

  for (let start = 0; start < matches.length; start += chunkSize) {
    const chunk = matches.slice(start, start + chunkSize);
    const params = [];
    const valuesSql = chunk
      .map((match, idx) => {
        const base = idx * colsPerRow;
        const isCompleted = match.status === 'completed';
        params.push(
          match.id,
          match.series,
          match.stage,
          match.format,
          match.status,
          match.startTime,
          match.venue,
          match.country || null,
          JSON.stringify(match.team1),
          JSON.stringify(match.team2),
          match.toss || null,
          match.result || null,
          match.winningTeamId || null,
          JSON.stringify(match.umpires || []),
          JSON.stringify(match.innings || []),
          JSON.stringify(match.team1Squad || []),
          JSON.stringify(match.team2Squad || []),
          isCompleted,
          isCompleted ? nowIso : null,
          nowIso
        );
        const placeholders = Array.from({ length: colsPerRow }, (_, c) => `$${base + c + 1}`);
        return `(${placeholders.join(', ')})`;
      })
      .join(', ');

    await db.execute(
      `
        INSERT INTO matches (
          id, series, stage, format, status, start_time, venue, country,
          team1_json, team2_json, toss, result, winning_team_id,
          umpires_json, innings_json, team1_squad_json, team2_squad_json,
          evaluated, evaluated_at, updated_at
        ) VALUES ${valuesSql}
        ON CONFLICT (id) DO UPDATE SET
          series = EXCLUDED.series,
          stage = EXCLUDED.stage,
          format = EXCLUDED.format,
          status = EXCLUDED.status,
          start_time = EXCLUDED.start_time,
          venue = EXCLUDED.venue,
          country = EXCLUDED.country,
          team1_json = EXCLUDED.team1_json,
          team2_json = EXCLUDED.team2_json,
          toss = EXCLUDED.toss,
          result = EXCLUDED.result,
          winning_team_id = EXCLUDED.winning_team_id,
          umpires_json = EXCLUDED.umpires_json,
          innings_json = EXCLUDED.innings_json,
          team1_squad_json = EXCLUDED.team1_squad_json,
          team2_squad_json = EXCLUDED.team2_squad_json,
          updated_at = EXCLUDED.updated_at
      `,
      params
    );
  }
}

async function upsertMatch(db, match) {
  await upsertMatches(db, [match]);
}

async function seedMatchesIfMissing(db, matches) {
  const countRow = await db.queryOne('SELECT COUNT(*) AS count FROM matches');
  if (Number(countRow.count) > 0) return;

  await db.transaction(async (tx) => {
    await upsertMatches(tx, matches);
  });
}

async function seedDemoUsersIfEmpty(db, currentMonth) {
  const countRow = await db.queryOne('SELECT COUNT(*) AS count FROM users');
  if (Number(countRow.count) > 0) return;

  const nowIso = new Date().toISOString();
  const demoUsers = [
    {
      username: 'WicketAdmin',
      email: 'admin@wicketly.app',
      mobile: '+91-9876500001',
      country: 'India',
      password: process.env.DEMO_ADMIN_PASSWORD || 'Admin123!',
      role: 'admin',
      points: 85,
    },
    {
      username: 'AaravSharma',
      email: 'aarav@wicketly.app',
      mobile: '+91-9876543210',
      country: 'India',
      password: process.env.DEMO_USER_PASSWORD || 'Wicketly123!',
      role: 'user',
      points: 165,
    },
    {
      username: 'LiamAussie',
      email: 'liam@wicketly.app',
      mobile: '+61-412345678',
      country: 'Australia',
      password: process.env.DEMO_USER_PASSWORD || 'Wicketly123!',
      role: 'user',
      points: 140,
    },
    {
      username: 'ChloeLords',
      email: 'chloe@wicketly.app',
      mobile: '+44-7700900123',
      country: 'England',
      password: process.env.DEMO_USER_PASSWORD || 'Wicketly123!',
      role: 'user',
      points: 115,
    },
    {
      username: 'ZainExpress',
      email: 'zain@wicketly.app',
      mobile: '+92-3001234567',
      country: 'Pakistan',
      password: process.env.DEMO_USER_PASSWORD || 'Wicketly123!',
      role: 'user',
      points: 95,
    },
  ];

  await db.transaction(async (tx) => {
    for (const u of demoUsers) {
      const inserted = await tx.queryOne(
        `
          INSERT INTO users (username, email, mobile_number, country, password_hash, role, total_points, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING id
        `,
        [
          u.username,
          u.email,
          u.mobile,
          u.country,
          hashPassword(u.password),
          u.role,
          u.points,
          nowIso,
        ]
      );
      const userId = Number(inserted.id);
      await tx.execute(
        `
          INSERT INTO monthly_user_points (month_key, user_id, points, predictions_count, updated_at)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (month_key, user_id) DO NOTHING
        `,
        [currentMonth, userId, u.points, 3, nowIso]
      );
    }
  });
}

function rowToMatch(row) {
  if (!row) return null;
  return {
    id: row.id,
    series: row.series,
    stage: row.stage,
    format: row.format,
    status: row.status,
    startTime: toIso(row.start_time),
    venue: row.venue,
    country: row.country,
    team1: parseJson(row.team1_json, null),
    team2: parseJson(row.team2_json, null),
    toss: row.toss,
    result: row.result,
    winningTeamId: row.winning_team_id,
    umpires: parseJson(row.umpires_json, []),
    innings: parseJson(row.innings_json, []),
    team1Squad: parseJson(row.team1_squad_json, []),
    team2Squad: parseJson(row.team2_squad_json, []),
    evaluated: Boolean(row.evaluated),
    evaluatedAt: toIso(row.evaluated_at),
  };
}

module.exports = {
  DEFAULT_SCORING_RULES,
  getCurrentMonthKey,
  parseJson,
  toIso,
  toDateOnly,
  initDatabase,
  upsertMatch,
  upsertMatches,
  rowToMatch,
};
