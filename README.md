# Wicketly — Live Cricket Scores, Predictions & Monthly Leaderboard MVP

Wicketly is a full-stack Flutter + Node.js/Express cricket application featuring live & upcoming match tracking (via CricAPI or local mock mode), match predictions with configurable partial scoring, monthly leaderboards with automatic month archival, and admin-verified monthly ticket rewards.

---

## Project Structure

- `lib/` — Flutter frontend
  - `lib/core/` — Theme, colors, formatters, reusable widgets, environment config (`app_config.dart`)
  - `lib/data/` — Match & app models, `ApiClient`, `ApiMatchService`, `MockMatchService`, `BackendService`
  - `lib/features/` — `auth` (Login, Register), `home`, `matches`, `match_details`, `predictions` (`PredictionScreen`, `PredictionsHubScreen`), `leaderboard`, `profile`, `admin` (`AdminScreen`), `shell` (`MainShell`)
- `wicketly_backend/` — Node.js + Express backend with built-in SQLite (`node:sqlite`)
  - `server.js` — Server entrypoint
  - `app.js` — Express routes (auth, matches/CricAPI proxy, predictions, leaderboard, rewards, admin)
  - `db.js` — SQLite schema initialization, foreign keys, indexes, and seed data
  - `auth.js` — `scrypt` password hashing & HMAC-SHA256 JWT authentication
  - `scoringService.js` — Configurable partial scoring, match evaluation, monthly rollover, archival, and country-matched reward selection
  - `cricApiService.js` — CricAPI integration with TTL caching & `USE_MOCK_API` mode
  - `mockData.js` — Mock cricket matches, scorecards, squads, and upcoming series catalog

---

## Database Setup & Backend Configuration

The backend uses **Node.js 24's built-in `node:sqlite`** (`DatabaseSync`), requiring **no external database server or native build tools**. The SQLite database file is created and migrated automatically on startup at `wicketly_backend/data/wicketly.db` (or the path specified in `DB_PATH`).

### 1. Configure Environment Variables

Copy the example environment file:

```bash
cd wicketly_backend
cp .env.example .env
```

Edit `wicketly_backend/.env`:

- **Development / Mock Mode (default — consumes zero CricAPI quota):**
  ```env
  PORT=3000
  USE_MOCK_API=true
  JWT_SECRET=change_this_to_a_long_random_secret
  SEED_DEMO_DATA=true
  ```
- **Live CricAPI Mode:**
  ```env
  PORT=3000
  USE_MOCK_API=false
  CRIC_API_KEY=your_real_cricapi_key
  JWT_SECRET=change_this_to_a_long_random_secret
  SEED_DEMO_DATA=false
  ```
  > Never put `CRIC_API_KEY` or passwords in Flutter frontend code. Live CricAPI responses are cached with TTL in `cricApiService.js` to minimize quota usage.

### 2. Install & Run the Backend

```bash
cd wicketly_backend
npm install
npm start
```

Backend runs on `http://localhost:3000`.

### 3. Seeded Development Accounts (when `SEED_DEMO_DATA=true`)

- **Admin Account:** `admin@wicketly.app` / `Admin123!` (access to Admin Console for match simulation/evaluation, month rollover, scoring rule updates, and manual reward verification/delivery)
- **Sample Predictor Account:** `aarav@wicketly.app` / `Wicketly123!` (plus sample leaderboard competitors across India, Australia, England, and Pakistan)

---

## Running & Testing the Flutter Frontend

### Connect to the Node.js Backend (Mock or Live backend mode)

```bash
flutter pub get
flutter run
```

By default:
- On Android emulator, `AppConfig.baseUrl` uses `http://10.0.2.2:3000`.
- On Web / Windows / iOS / macOS, `AppConfig.baseUrl` uses `http://localhost:3000`.
- Override with:
  ```bash
  flutter run --dart-define=API_BASE_URL=http://YOUR_HOST:3000
  ```
- To run Flutter completely standalone without a running Node server:
  ```bash
  flutter run --dart-define=USE_LOCAL_MOCK=true
  ```

---

## Automated Tests

### Backend Tests (`node:test`)
```bash
cd wicketly_backend
npm test
```

### Flutter Static Analysis & Widget Tests
```bash
flutter analyze
flutter test
```

---

## Key Gameplay & Admin Flows

1. **Predictions:** Open any upcoming match (from Home, Matches, or the **Predict** tab) and submit predictions for **Match Winner**, **Final Team Score**, **Individual Player Runs**, and **Top-Performing Bowler**. Duplicate predictions of the same type for a match are prevented, and predictions lock once the match begins.
2. **Partial Scoring:** When a match finishes (or is simulated via the Admin Console's **Complete** button), points are calculated automatically using configurable rules (`scoring_rules` table) — exact match for winner, closeness-based partial points for team score and player runs, and wicket/economy ranking points for top bowler.
3. **Monthly Leaderboards & Rewards:** Rankings reset each month automatically, archiving prior months into `monthly_leaderboard_archives`. **Rank #1** receives a **VIP cricket ticket** and **Rank #2** receives a **Standard cricket ticket** for an eligible upcoming series in their country (or nearest available country). Admins verify winners and arrange ticket delivery manually in the **Admin Console -> Rewards** tab.
