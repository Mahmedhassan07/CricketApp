const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env.local') });

const { initDatabase } = require('./db');
const { createApp } = require('./app');
const { ensureMonthlyRollover } = require('./scoringService');

const PORT = Number(process.env.PORT || 3000);
const USE_MOCK_API = process.env.USE_MOCK_API !== 'false';
const SEED_DEMO_DATA = process.env.SEED_DEMO_DATA !== 'false';
const JWT_SECRET = process.env.JWT_SECRET || 'wicketly_dev_secret_change_me';

if (!process.env.JWT_SECRET) {
  console.warn('WARNING: JWT_SECRET is not set in .env; using development fallback secret.');
}

async function start() {
  const db = await initDatabase(process.env.DB_PATH, {
    seedMockMatches: USE_MOCK_API,
    seedDemoData: SEED_DEMO_DATA,
  });

  const rollover = await ensureMonthlyRollover(db);

  const app = createApp({
    db,
    config: {
      jwtSecret: JWT_SECRET,
      cricApiKey: process.env.CRIC_API_KEY,
      useMockApi: USE_MOCK_API,
    },
  });

  app.listen(PORT, () => {
    console.log(
      `Wicketly backend running on port ${PORT} (db=${db.isPostgres ? 'postgres' : 'sqlite'}, mode=${USE_MOCK_API ? 'mock' : 'live'}, activeMonth=${rollover.currentMonthKey})`
    );
  });
}

start().catch((err) => {
  console.error('Failed to start Wicketly backend:', err);
  process.exit(1);
});
