
require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

const API_KEY = process.env.CRIC_API_KEY;
const BASE_URL = 'https://api.cricapi.com/v1';

async function fetchFromCricAPI(endpoint, params = {}) {
  const url = new URL(`${BASE_URL}/${endpoint}`);

  url.searchParams.set('apikey', API_KEY);

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  const response = await fetch(url);
  const data = await response.json();

  return { status: response.status, data };
}

app.get('/', (req, res) => {
  res.send('Wicketly API is running!');
});

// Current matches
app.get('/api/currentMatches', async (req, res) => {
  try {
    const result = await fetchFromCricAPI('currentMatches', {
      offset: req.query.offset || '0',
    });
    res.status(result.status).json(result.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch current matches' });
  }
});

// Upcoming matches
app.get('/api/matches', async (req, res) => {
  try {
    const result = await fetchFromCricAPI('matches', {
      offset: req.query.offset || '0',
    });
    res.status(result.status).json(result.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

// Match scorecard
app.get('/api/match_scorecard', async (req, res) => {
  try {
    const result = await fetchFromCricAPI('match_scorecard', {
      id: req.query.id,
    });
    res.status(result.status).json(result.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch scorecard' });
  }
});

// Match squad
app.get('/api/match_squad', async (req, res) => {
  try {
    const result = await fetchFromCricAPI('match_squad', {
      id: req.query.id,
    });
    res.status(result.status).json(result.data);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch squad' });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Wicketly backend running on port ${PORT}`);
});
