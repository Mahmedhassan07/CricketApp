const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env.local'), quiet: true });

const { initDatabase } = require('../db');
const { createApp } = require('../app');
const { ensureMonthlyRollover } = require('../scoringService');

let appPromise = null;

async function getApp() {
  if (!appPromise) {
    appPromise = (async () => {
      const useMockApi = process.env.USE_MOCK_API !== 'false';
      const seedDemoData = process.env.SEED_DEMO_DATA !== 'false';
      const jwtSecret = process.env.JWT_SECRET || 'wicketly_dev_secret_change_me';

      const db = await initDatabase(process.env.DB_PATH, {
        seedMockMatches: useMockApi,
        seedDemoData,
      });

      await ensureMonthlyRollover(db);

      return createApp({
        db,
        config: {
          jwtSecret,
          cricApiKey: process.env.CRIC_API_KEY,
          useMockApi,
        },
      });
    })().catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

module.exports = async (req, res) => {
  const app = await getApp();
  return app(req, res);
};
