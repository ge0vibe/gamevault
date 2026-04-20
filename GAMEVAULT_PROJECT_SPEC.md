# GameVault — Project Specification

> A personal game library manager and analytics dashboard. Track your backlog, journal your playthroughs, and visualize your gaming life.

---

## 1. Vision

GameVault is a personal gaming dashboard that starts as a backlog tracker and evolves into a rich data-visualization platform for your entire gaming history. Every feature is designed with analytics in mind — every status change, rating, session log, and tag becomes a data point that feeds into an increasingly powerful dashboard.

The UI philosophy: **games are visual**. Cover art drives the layout. The interface should feel like browsing a curated collection, not managing a spreadsheet.

---

## 2. Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js 14 (App Router) | Fullstack React, API routes for Steam/IGDB, SSR for fast loads, easy Vercel deploy |
| **Database** | Supabase (PostgreSQL) | Relational DB for complex analytics queries, built-in auth, real-time subscriptions, row-level security |
| **ORM** | Drizzle ORM | Type-safe, lightweight, excellent PostgreSQL support, easy migrations |
| **Styling** | Tailwind CSS + shadcn/ui | Consistent design system, accessible components, dark-mode first |
| **Charts/DataViz** | Recharts (Phase 1) → D3.js (Phase 3+) | Recharts for quick wins, D3 for custom advanced visualizations later |
| **State Management** | Zustand + TanStack Query | Zustand for UI state, TanStack Query for server state/caching |
| **Drag & Drop** | dnd-kit | Accessible, performant, built for React |
| **Auth** | Supabase Auth | Email/password + OAuth (Discord, Steam OpenID) |
| **Image Storage** | Supabase Storage | Custom cover uploads, screenshots |
| **Deployment** | Vercel | Zero-config Next.js hosting, edge functions, analytics |

### Why These Choices

**Supabase over Firebase:** PostgreSQL gives us real SQL for complex analytics — window functions, CTEs, aggregations. Firebase's NoSQL would fight us when we build data-heavy dashboards. Supabase also gives us Postgres functions and views, which we'll use heavily for pre-computed analytics.

**Drizzle over Prisma:** Lighter bundle, closer to raw SQL (important for analytics queries), faster cold starts on serverless.

**Next.js App Router:** Server components let us fetch data without shipping JS to the client. API routes keep Steam/IGDB integration server-side. Layouts give us persistent sidebar/nav without re-renders.

---

## 3. Database Schema

Designed for analytics from day one. Every table includes timestamps and soft-delete support. The schema uses junction tables for many-to-many relationships and dedicated event/log tables for time-series analytics.

### 3.1 Core Tables

```sql
-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT UNIQUE NOT NULL,
  username      TEXT UNIQUE,
  avatar_url    TEXT,
  steam_id      TEXT UNIQUE,            -- linked Steam account
  timezone      TEXT DEFAULT 'UTC',
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- GAMES (canonical game entries)
-- ============================================================
CREATE TABLE games (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title         TEXT NOT NULL,
  slug          TEXT UNIQUE NOT NULL,    -- URL-friendly identifier
  cover_url     TEXT,                    -- primary cover art
  banner_url    TEXT,                    -- wide banner/hero image
  description   TEXT,
  release_date  DATE,
  developer     TEXT,
  publisher     TEXT,
  steam_app_id  INTEGER UNIQUE,         -- nullable for non-Steam games
  igdb_id       INTEGER UNIQUE,         -- for enriched metadata later
  metacritic    INTEGER,
  avg_playtime  INTEGER,                -- community average in minutes
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- PLATFORMS
-- ============================================================
CREATE TABLE platforms (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT UNIQUE NOT NULL,    -- 'PC', 'PS5', 'Switch', etc.
  icon_url      TEXT,
  sort_order    INTEGER DEFAULT 0
);

-- ============================================================
-- GENRES
-- ============================================================
CREATE TABLE genres (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT UNIQUE NOT NULL,    -- 'RPG', 'FPS', 'Roguelike', etc.
  slug          TEXT UNIQUE NOT NULL,
  color         TEXT                     -- hex color for UI tags
);

-- ============================================================
-- TAGS (user-defined, freeform)
-- ============================================================
CREATE TABLE tags (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  color         TEXT,
  UNIQUE(user_id, name)
);
```

### 3.2 User-Game Relationship (the core of the app)

```sql
-- ============================================================
-- USER_GAMES (the user's personal library entry for a game)
-- This is the central table — it connects a user to a game
-- with all their personal metadata.
-- ============================================================
CREATE TYPE game_status AS ENUM (
  'backlog',
  'up_next',
  'playing',
  'completed',
  'dropped',
  'on_hold',
  'wishlist'
);

CREATE TABLE user_games (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE,
  game_id         UUID REFERENCES games(id) ON DELETE CASCADE,
  status          game_status DEFAULT 'backlog',
  priority_rank   INTEGER,                -- sort order within status group
  rating          DECIMAL(3,1),           -- 0.0–10.0 scale, half-point precision
  playtime_mins   INTEGER DEFAULT 0,      -- total tracked playtime
  completion_pct  INTEGER,                -- 0–100, manual or auto
  started_at      DATE,
  completed_at    DATE,
  dropped_at      DATE,
  platform_id     UUID REFERENCES platforms(id),
  is_favorite     BOOLEAN DEFAULT false,
  is_replay       BOOLEAN DEFAULT false,  -- distinguishes replays in analytics
  replay_of       UUID REFERENCES user_games(id), -- links to original playthrough
  notes_summary   TEXT,                   -- quick one-liner visible on card
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, game_id, platform_id)   -- can own same game on multiple platforms
);

-- Index for fast status filtering and priority sorting
CREATE INDEX idx_user_games_status ON user_games(user_id, status, priority_rank);
CREATE INDEX idx_user_games_rating ON user_games(user_id, rating DESC);
```

### 3.3 Journal, Notes & Sessions

```sql
-- ============================================================
-- JOURNAL_ENTRIES (timestamped thoughts per game)
-- Think of this as a play diary. Each entry is a moment in time.
-- ============================================================
CREATE TABLE journal_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_game_id    UUID REFERENCES user_games(id) ON DELETE CASCADE,
  content         TEXT NOT NULL,
  mood            TEXT,                   -- 'loving_it', 'frustrated', 'meh', 'blown_away', etc.
  spoiler         BOOLEAN DEFAULT false,
  hours_at_time   INTEGER,               -- playtime when this was written
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- PLAY_SESSIONS (granular time tracking — Phase 2+)
-- For users who want detailed session-level analytics
-- ============================================================
CREATE TABLE play_sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_game_id    UUID REFERENCES user_games(id) ON DELETE CASCADE,
  started_at      TIMESTAMPTZ NOT NULL,
  ended_at        TIMESTAMPTZ,
  duration_mins   INTEGER GENERATED ALWAYS AS (
    EXTRACT(EPOCH FROM (ended_at - started_at)) / 60
  ) STORED,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- Index for time-series analytics
CREATE INDEX idx_play_sessions_time ON play_sessions(user_game_id, started_at);
```

### 3.4 Analytics Event Log

```sql
-- ============================================================
-- STATUS_HISTORY (tracks every status change for analytics)
-- This powers: "time in backlog before playing", 
-- "average time to complete", "drop rate by genre", etc.
-- ============================================================
CREATE TABLE status_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_game_id    UUID REFERENCES user_games(id) ON DELETE CASCADE,
  from_status     game_status,
  to_status       game_status NOT NULL,
  changed_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_status_history_time ON status_history(user_game_id, changed_at);

-- ============================================================
-- RATING_HISTORY (tracks rating changes over time)
-- Shows how opinions evolve — did you rate it higher after DLC?
-- ============================================================
CREATE TABLE rating_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_game_id    UUID REFERENCES user_games(id) ON DELETE CASCADE,
  old_rating      DECIMAL(3,1),
  new_rating      DECIMAL(3,1),
  changed_at      TIMESTAMPTZ DEFAULT now()
);
```

### 3.5 Junction Tables

```sql
-- Game ↔ Genre (many-to-many)
CREATE TABLE game_genres (
  game_id   UUID REFERENCES games(id) ON DELETE CASCADE,
  genre_id  UUID REFERENCES genres(id) ON DELETE CASCADE,
  PRIMARY KEY (game_id, genre_id)
);

-- Game ↔ Platform (many-to-many, which platforms a game is available on)
CREATE TABLE game_platforms (
  game_id       UUID REFERENCES games(id) ON DELETE CASCADE,
  platform_id   UUID REFERENCES platforms(id) ON DELETE CASCADE,
  PRIMARY KEY (game_id, platform_id)
);

-- UserGame ↔ Tag (many-to-many, user's personal tags)
CREATE TABLE user_game_tags (
  user_game_id  UUID REFERENCES user_games(id) ON DELETE CASCADE,
  tag_id        UUID REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (user_game_id, tag_id)
);
```

### 3.6 Collections (Phase 2+)

```sql
-- ============================================================
-- COLLECTIONS (user-curated lists)
-- "Best of 2024", "Cozy Games", "Play with Partner", etc.
-- ============================================================
CREATE TABLE collections (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  cover_url     TEXT,
  is_public     BOOLEAN DEFAULT false,
  sort_order    INTEGER DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT now(),
  updated_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE collection_items (
  collection_id UUID REFERENCES collections(id) ON DELETE CASCADE,
  user_game_id  UUID REFERENCES user_games(id) ON DELETE CASCADE,
  sort_order    INTEGER DEFAULT 0,
  added_at      TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (collection_id, user_game_id)
);
```

### 3.7 Pre-computed Analytics Views

```sql
-- ============================================================
-- DATABASE VIEWS for dashboard queries
-- These avoid expensive joins on every page load
-- ============================================================

-- Library overview stats
CREATE VIEW v_library_stats AS
SELECT
  user_id,
  COUNT(*) AS total_games,
  COUNT(*) FILTER (WHERE status = 'completed') AS completed,
  COUNT(*) FILTER (WHERE status = 'playing') AS currently_playing,
  COUNT(*) FILTER (WHERE status = 'backlog') AS in_backlog,
  COUNT(*) FILTER (WHERE status = 'dropped') AS dropped,
  COUNT(*) FILTER (WHERE status = 'wishlist') AS wishlisted,
  ROUND(AVG(rating) FILTER (WHERE rating IS NOT NULL), 1) AS avg_rating,
  SUM(playtime_mins) AS total_playtime_mins,
  ROUND(
    100.0 * COUNT(*) FILTER (WHERE status = 'completed') / NULLIF(COUNT(*), 0), 1
  ) AS completion_rate
FROM user_games
GROUP BY user_id;

-- Genre breakdown
CREATE VIEW v_genre_stats AS
SELECT
  ug.user_id,
  g.name AS genre,
  g.color,
  COUNT(*) AS game_count,
  COUNT(*) FILTER (WHERE ug.status = 'completed') AS completed_count,
  ROUND(AVG(ug.rating) FILTER (WHERE ug.rating IS NOT NULL), 1) AS avg_rating,
  SUM(ug.playtime_mins) AS total_playtime
FROM user_games ug
  JOIN game_genres gg ON gg.game_id = ug.game_id
  JOIN genres g ON g.id = gg.genre_id
GROUP BY ug.user_id, g.name, g.color;

-- Monthly activity (games completed/started per month)
CREATE VIEW v_monthly_activity AS
SELECT
  user_id,
  DATE_TRUNC('month', completed_at) AS month,
  COUNT(*) FILTER (WHERE completed_at IS NOT NULL) AS games_completed,
  COUNT(*) FILTER (WHERE started_at IS NOT NULL) AS games_started,
  SUM(playtime_mins) AS playtime_mins
FROM user_games
WHERE completed_at IS NOT NULL OR started_at IS NOT NULL
GROUP BY user_id, DATE_TRUNC('month', COALESCE(completed_at, started_at));
```

---

## 4. Project Structure

```
gamevault/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout (sidebar, nav, theme)
│   │   ├── page.tsx                  # Dashboard / home
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── library/
│   │   │   ├── page.tsx              # Full library grid/list view
│   │   │   └── [status]/page.tsx     # Filtered by status (backlog, playing, etc.)
│   │   ├── games/
│   │   │   └── [slug]/
│   │   │       ├── page.tsx          # Game detail page
│   │   │       └── journal/page.tsx  # Journal entries for this game
│   │   ├── backlog/
│   │   │   └── page.tsx              # Prioritized backlog with drag-and-drop
│   │   ├── analytics/
│   │   │   ├── page.tsx              # Analytics dashboard hub
│   │   │   ├── playtime/page.tsx     # Playtime deep dive
│   │   │   ├── genres/page.tsx       # Genre analysis
│   │   │   ├── ratings/page.tsx      # Rating distributions & trends
│   │   │   ├── timeline/page.tsx     # Gaming timeline / history
│   │   │   └── year-in-review/page.tsx  # Annual wrapped-style summary
│   │   ├── collections/
│   │   │   ├── page.tsx              # All collections
│   │   │   └── [id]/page.tsx         # Single collection view
│   │   ├── import/
│   │   │   └── page.tsx              # Steam import + CSV upload
│   │   ├── settings/
│   │   │   └── page.tsx
│   │   └── api/
│   │       ├── steam/
│   │       │   ├── import/route.ts   # Fetch user's Steam library
│   │       │   └── game/[appId]/route.ts  # Get Steam game details
│   │       ├── games/
│   │       │   ├── route.ts          # CRUD operations
│   │       │   ├── [id]/route.ts
│   │       │   └── search/route.ts   # Search games DB + Steam store
│   │       ├── user-games/
│   │       │   ├── route.ts
│   │       │   ├── [id]/route.ts
│   │       │   ├── reorder/route.ts  # Batch priority update
│   │       │   └── status/route.ts   # Status change (logs to history)
│   │       ├── journal/
│   │       │   └── route.ts
│   │       ├── analytics/
│   │       │   ├── overview/route.ts
│   │       │   ├── genres/route.ts
│   │       │   ├── playtime/route.ts
│   │       │   ├── timeline/route.ts
│   │       │   └── year-review/route.ts
│   │       └── collections/
│   │           └── route.ts
│   ├── components/
│   │   ├── ui/                       # shadcn/ui primitives
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx           # Main navigation sidebar
│   │   │   ├── Header.tsx
│   │   │   ├── MobileNav.tsx
│   │   │   └── ThemeToggle.tsx
│   │   ├── games/
│   │   │   ├── GameCard.tsx          # Cover art card (grid view)
│   │   │   ├── GameRow.tsx           # Compact list row
│   │   │   ├── GameDetail.tsx        # Full detail panel/page
│   │   │   ├── GameSearch.tsx        # Search with autocomplete
│   │   │   ├── GameStatusBadge.tsx
│   │   │   ├── RatingInput.tsx       # Star/number rating widget
│   │   │   └── CoverArt.tsx          # Responsive cover image with fallback
│   │   ├── library/
│   │   │   ├── LibraryGrid.tsx       # Grid layout with filters
│   │   │   ├── LibraryList.tsx       # Table/list layout
│   │   │   ├── LibraryFilters.tsx    # Status, genre, platform, rating filters
│   │   │   ├── SortControls.tsx
│   │   │   └── ViewToggle.tsx        # Grid/list/compact toggle
│   │   ├── backlog/
│   │   │   ├── BacklogBoard.tsx      # Kanban-style board
│   │   │   ├── BacklogList.tsx       # Sortable priority list
│   │   │   └── DragHandle.tsx
│   │   ├── journal/
│   │   │   ├── JournalEntry.tsx
│   │   │   ├── JournalEditor.tsx     # Rich text / markdown editor
│   │   │   └── JournalTimeline.tsx
│   │   ├── analytics/
│   │   │   ├── StatCard.tsx          # Single metric display
│   │   │   ├── PlaytimeChart.tsx     # Time-series playtime
│   │   │   ├── GenreBreakdown.tsx    # Pie/donut chart
│   │   │   ├── RatingDistribution.tsx # Histogram
│   │   │   ├── CompletionFunnel.tsx  # Backlog → completed funnel
│   │   │   ├── MonthlyActivity.tsx   # Games per month bar chart
│   │   │   ├── GamingTimeline.tsx    # Horizontal timeline viz
│   │   │   ├── HeatmapCalendar.tsx   # GitHub-style activity heatmap
│   │   │   └── YearInReview.tsx      # Spotify Wrapped-style summary
│   │   ├── import/
│   │   │   ├── SteamImport.tsx
│   │   │   ├── CsvImport.tsx
│   │   │   └── ImportPreview.tsx     # Review before confirming import
│   │   └── shared/
│   │       ├── EmptyState.tsx
│   │       ├── LoadingSkeleton.tsx
│   │       ├── ConfirmDialog.tsx
│   │       └── InfiniteScroll.tsx
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts             # Browser client
│   │   │   ├── server.ts             # Server-side client
│   │   │   ├── middleware.ts         # Auth middleware
│   │   │   └── types.ts             # Generated DB types
│   │   ├── steam/
│   │   │   ├── api.ts               # Steam Web API wrapper
│   │   │   └── transforms.ts        # Map Steam data → our schema
│   │   ├── db/
│   │   │   ├── schema.ts            # Drizzle schema definitions
│   │   │   ├── migrations/          # Drizzle migration files
│   │   │   └── seed.ts              # Seed data (genres, platforms)
│   │   ├── analytics/
│   │   │   ├── queries.ts           # Complex analytics SQL
│   │   │   └── computations.ts      # Client-side data transforms
│   │   └── utils/
│   │       ├── dates.ts
│   │       ├── formatting.ts        # Playtime formatting, etc.
│   │       └── slugify.ts
│   ├── hooks/
│   │   ├── useLibrary.ts            # Library CRUD operations
│   │   ├── useGameStatus.ts         # Status change with optimistic UI
│   │   ├── useBacklogOrder.ts       # Drag-and-drop reorder
│   │   ├── useAnalytics.ts          # Analytics data fetching
│   │   └── useDebounce.ts
│   ├── stores/
│   │   ├── libraryStore.ts          # Zustand: filters, view prefs
│   │   └── uiStore.ts              # Zustand: sidebar, modals, theme
│   └── types/
│       ├── game.ts
│       ├── analytics.ts
│       └── steam.ts
├── public/
│   ├── placeholder-cover.png
│   └── icons/
├── supabase/
│   ├── migrations/                  # Supabase migration files
│   └── seed.sql
├── drizzle.config.ts
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── .env.local.example
```

---

## 5. API Route Design

### 5.1 Game Library CRUD

| Method | Route | Description |
|---|---|---|
| GET | `/api/user-games` | List user's games (filterable by status, genre, platform, rating) |
| POST | `/api/user-games` | Add game to library |
| PATCH | `/api/user-games/[id]` | Update game entry (status, rating, notes, etc.) |
| DELETE | `/api/user-games/[id]` | Remove from library |
| PATCH | `/api/user-games/status` | Change status (auto-logs to status_history) |
| PATCH | `/api/user-games/reorder` | Batch update priority_rank for drag-and-drop |

### 5.2 Steam Integration

| Method | Route | Description |
|---|---|---|
| GET | `/api/steam/import` | Fetch owned games from Steam Web API |
| GET | `/api/steam/game/[appId]` | Get details + cover art for a Steam game |
| POST | `/api/steam/sync` | Sync playtime data from Steam |

### 5.3 Analytics

| Method | Route | Description |
|---|---|---|
| GET | `/api/analytics/overview` | Library stats (total, completion rate, avg rating) |
| GET | `/api/analytics/genres` | Genre breakdown with ratings and playtime |
| GET | `/api/analytics/playtime` | Playtime trends over time |
| GET | `/api/analytics/timeline` | Gaming history timeline |
| GET | `/api/analytics/completion-funnel` | Status flow analytics |
| GET | `/api/analytics/year-review/[year]` | Year-in-review data |

### 5.4 Journal

| Method | Route | Description |
|---|---|---|
| GET | `/api/journal?gameId=` | Get journal entries for a game |
| POST | `/api/journal` | Create journal entry |
| PATCH | `/api/journal/[id]` | Edit entry |
| DELETE | `/api/journal/[id]` | Delete entry |

---

## 6. Key UI/UX Decisions

### Navigation
Left sidebar with: Dashboard, Library, Backlog, Analytics (expandable submenu), Collections, Import, Settings. The sidebar collapses to icons on smaller screens.

### Library View
Default is a **grid of game covers** — large, beautiful artwork cards. Each card shows: cover art (dominant), title overlay at bottom, status badge (colored chip), rating (if set), and a subtle playtime indicator. Hover reveals quick actions: change status, rate, favorite.

Alternative **list view** for power users: compact rows with sortable columns (title, status, rating, playtime, genre, platform, date added).

### Game Detail Page
Hero banner at top (game's banner art or blurred cover). Below: two-column layout. Left column: large cover, quick stats (playtime, rating, status, platform). Right column: tabbed content — Overview (description, genres, tags, developer info), Journal (chronological entries with mood tags), Notes (single editable text field for quick thoughts), Sessions (play session log, Phase 2).

### Backlog Manager
Two modes: **Priority List** (sortable list, drag to reorder, number rankings visible) and **Kanban Board** (columns for Backlog / Up Next / Playing, drag between columns to change status and reorder).

### Analytics Dashboard
Card-based layout. Top row: key metrics (StatCards) — total games, completion rate, avg rating, total playtime, currently playing count. Below: configurable grid of charts. Users can eventually customize which charts appear and their layout.

### Color System
Each game status gets a distinct color used consistently across the app:
- Backlog: slate/gray
- Up Next: amber/yellow
- Playing: blue
- Completed: green
- Dropped: red
- On Hold: purple
- Wishlist: pink

---

## 7. Phased Build Plan

### Phase 1 — Foundation (MVP)
**Goal:** Working library with CRUD, status management, and basic dashboard.

1. **Project scaffolding** — Next.js, Supabase, Drizzle, Tailwind, shadcn/ui setup
2. **Database** — Core schema (users, games, user_games, genres, platforms, tags), seed data, Drizzle migrations
3. **Auth** — Supabase email/password auth, protected routes, middleware
4. **Game library CRUD** — Add games manually (search by title with autocomplete), edit, remove
5. **Library views** — Grid view with cover art cards, list view, status filter tabs
6. **Game detail page** — Cover art, metadata, status selector, rating input, notes field
7. **Status management** — Change status with status_history logging
8. **Basic dashboard** — StatCards (total games, completion rate, avg rating, playtime), genre donut chart, status distribution bar chart
9. **Theme** — Dark mode default, light mode toggle, consistent color system

**Deliverable:** You can add games, categorize them, rate them, write notes, and see basic stats.

---

### Phase 2 — Steam + Backlog + Journal
**Goal:** Import real data, manage your backlog with drag-and-drop, and journal your playthroughs.

1. **Steam API integration** — Import owned games with playtime, cover art from Steam CDN
2. **Import flow** — Preview imported games, select which to add, auto-detect already-added games, conflict resolution
3. **Steam playtime sync** — Periodic sync to update playtime from Steam
4. **Backlog priority manager** — Drag-and-drop reordering with dnd-kit, priority rankings
5. **Kanban board** — Drag between status columns (Backlog → Up Next → Playing)
6. **Journal system** — Timestamped entries per game, mood tags, spoiler toggle, markdown support
7. **Enhanced filters** — Multi-select genre, platform, tag filters, rating range slider, search within library
8. **Sorting** — Sort by: title, rating, playtime, date added, date completed, priority

**Deliverable:** Full library imported from Steam, organized backlog, playthrough journal.

---

### Phase 3 — Analytics Deep Dive
**Goal:** Rich data visualizations that make your gaming history come alive.

1. **Playtime analytics** — Time-series chart (daily/weekly/monthly playtime), playtime by genre/platform stacked area chart
2. **Completion funnel** — Visual funnel: Backlog → Started → Completed, with drop-off rates
3. **Genre analysis** — Radar chart of genre preferences, genre vs. rating scatter plot, genre trends over time
4. **Rating analytics** — Distribution histogram, rating trends over time, highest/lowest rated breakdown
5. **Gaming timeline** — Horizontal timeline showing when you played each game, color-coded by status
6. **Activity heatmap** — GitHub-style calendar heatmap of gaming activity (from play sessions or status changes)
7. **Monthly/yearly summaries** — Games completed per month, playtime per month, rating averages over time
8. **Comparative stats** — "You complete 73% of RPGs but only 30% of platformers" style insights

**Deliverable:** A comprehensive analytics dashboard rivaling Spotify Wrapped for your gaming life.

---

### Phase 4 — Collections + Social + Polish
**Goal:** Curated lists, shareable profiles, and power-user features.

1. **Collections** — User-created lists ("Best of 2024", "Cozy Games", "Co-op Night"), custom cover images, reorderable
2. **Year in Review** — Annual Wrapped-style page with animated stats, top games, genre breakdown, total playtime, achievements
3. **CSV export** — Export library data as CSV for backup or external analysis
4. **Play sessions** — Manual session logging (started/ended), session notes, session-level analytics
5. **Advanced tags** — Tag-based filtering, tag analytics, auto-suggested tags based on genre
6. **Responsive design** — Full mobile optimization, touch-friendly drag-and-drop
7. **PWA support** — Installable progressive web app for quick access

---

### Phase 5+ — Future Vision
Ideas for continued growth:

- **IGDB/RAWG API** — Richer game metadata, screenshots, similar games, community ratings
- **Achievement tracking** — Import Steam achievements, track completion percentage
- **Price tracking** — IsThereAnyDeal API integration, wishlist price alerts
- **Social features** — Public profile page, share collections, compare libraries with friends
- **AI recommendations** — "Based on your ratings, you'd probably love..." using your personal data
- **Custom dashboards** — Drag-and-drop dashboard builder, choose which charts/widgets to display
- **D3.js visualizations** — Custom interactive charts (force-directed genre graphs, parallel coordinates for multi-dimensional analysis)
- **Multi-platform import** — GOG, Epic, PlayStation, Xbox library imports
- **Reading/watching list** — Expand beyond games to track other media (modular architecture supports this)

---

## 8. Environment Variables

```env
# .env.local.example

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Steam
STEAM_API_KEY=your-steam-web-api-key

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 9. Getting Started (for Claude Code)

```bash
# 1. Create the project
npx create-next-app@latest gamevault --typescript --tailwind --eslint --app --src-dir

# 2. Install dependencies
cd gamevault
npm install @supabase/supabase-js @supabase/ssr drizzle-orm postgres
npm install zustand @tanstack/react-query recharts @dnd-kit/core @dnd-kit/sortable
npm install -D drizzle-kit @types/node

# 3. Install shadcn/ui
npx shadcn@latest init
npx shadcn@latest add button card badge input textarea select dialog dropdown-menu tabs tooltip avatar separator skeleton sheet command popover

# 4. Set up Supabase
npx supabase init
npx supabase start  # local dev, or connect to hosted project

# 5. Run migrations
npx drizzle-kit push

# 6. Start dev server
npm run dev
```

---

## 10. Design Tokens Reference

```
Primary:        hsl(262, 80%, 60%)   — Purple (brand accent)
Background:     hsl(240, 10%, 6%)    — Near-black
Surface:        hsl(240, 8%, 10%)    — Card/panel background
Surface Hover:  hsl(240, 8%, 14%)    — Elevated surface
Border:         hsl(240, 6%, 18%)    — Subtle borders
Text Primary:   hsl(0, 0%, 95%)      — Near-white
Text Secondary: hsl(240, 5%, 55%)    — Muted text
Text Muted:     hsl(240, 5%, 35%)    — Very muted

Status Colors:
  Backlog:      hsl(220, 10%, 50%)   — Slate
  Up Next:      hsl(40, 90%, 55%)    — Amber
  Playing:      hsl(210, 90%, 55%)   — Blue
  Completed:    hsl(145, 70%, 45%)   — Green
  Dropped:      hsl(0, 75%, 55%)     — Red
  On Hold:      hsl(270, 60%, 55%)   — Purple
  Wishlist:     hsl(330, 70%, 55%)   — Pink
```
