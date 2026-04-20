-- ============================================================
-- GameVault — Full Database Setup
-- Paste this entire file into Supabase SQL Editor and run it.
-- ============================================================


-- ============================================================
-- SCHEMA MIGRATION
-- ============================================================

CREATE TYPE "public"."game_status" AS ENUM('backlog', 'up_next', 'playing', 'completed', 'dropped', 'on_hold', 'wishlist');

CREATE TABLE "game_genres" (
  "game_id" uuid NOT NULL,
  "genre_id" uuid NOT NULL,
  CONSTRAINT "game_genres_game_id_genre_id_pk" PRIMARY KEY("game_id","genre_id")
);

CREATE TABLE "game_platforms" (
  "game_id" uuid NOT NULL,
  "platform_id" uuid NOT NULL,
  CONSTRAINT "game_platforms_game_id_platform_id_pk" PRIMARY KEY("game_id","platform_id")
);

CREATE TABLE "games" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "cover_url" text,
  "banner_url" text,
  "description" text,
  "release_date" date,
  "developer" text,
  "publisher" text,
  "steam_app_id" integer,
  "igdb_id" integer,
  "metacritic" integer,
  "avg_playtime" integer,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "games_slug_unique" UNIQUE("slug"),
  CONSTRAINT "games_steam_app_id_unique" UNIQUE("steam_app_id"),
  CONSTRAINT "games_igdb_id_unique" UNIQUE("igdb_id")
);

CREATE TABLE "genres" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" text NOT NULL,
  "color" text,
  CONSTRAINT "genres_name_unique" UNIQUE("name"),
  CONSTRAINT "genres_slug_unique" UNIQUE("slug")
);

CREATE TABLE "journal_entries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_game_id" uuid NOT NULL,
  "content" text NOT NULL,
  "mood" text,
  "spoiler" boolean DEFAULT false,
  "hours_at_time" integer,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE "platforms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "icon_url" text,
  "sort_order" integer DEFAULT 0,
  CONSTRAINT "platforms_name_unique" UNIQUE("name")
);

CREATE TABLE "play_sessions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_game_id" uuid NOT NULL,
  "started_at" timestamp with time zone NOT NULL,
  "ended_at" timestamp with time zone,
  "duration_mins" integer,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE "rating_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_game_id" uuid NOT NULL,
  "old_rating" numeric(3, 1),
  "new_rating" numeric(3, 1),
  "changed_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE "status_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_game_id" uuid NOT NULL,
  "from_status" "game_status",
  "to_status" "game_status" NOT NULL,
  "changed_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE "tags" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "name" text NOT NULL,
  "color" text
);

CREATE TABLE "user_game_tags" (
  "user_game_id" uuid NOT NULL,
  "tag_id" uuid NOT NULL,
  CONSTRAINT "user_game_tags_user_game_id_tag_id_pk" PRIMARY KEY("user_game_id","tag_id")
);

CREATE TABLE "user_games" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "game_id" uuid NOT NULL,
  "status" "game_status" DEFAULT 'backlog',
  "priority_rank" integer,
  "rating" numeric(3, 1),
  "playtime_mins" integer DEFAULT 0,
  "completion_pct" integer,
  "started_at" date,
  "completed_at" date,
  "dropped_at" date,
  "platform_id" uuid,
  "is_favorite" boolean DEFAULT false,
  "is_replay" boolean DEFAULT false,
  "replay_of" uuid,
  "notes_summary" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now()
);

CREATE TABLE "users" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" text NOT NULL,
  "username" text,
  "avatar_url" text,
  "steam_id" text,
  "timezone" text DEFAULT 'UTC',
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "users_email_unique" UNIQUE("email"),
  CONSTRAINT "users_username_unique" UNIQUE("username"),
  CONSTRAINT "users_steam_id_unique" UNIQUE("steam_id")
);

-- Foreign keys
ALTER TABLE "game_genres" ADD CONSTRAINT "game_genres_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade;
ALTER TABLE "game_genres" ADD CONSTRAINT "game_genres_genre_id_genres_id_fk" FOREIGN KEY ("genre_id") REFERENCES "public"."genres"("id") ON DELETE cascade;
ALTER TABLE "game_platforms" ADD CONSTRAINT "game_platforms_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade;
ALTER TABLE "game_platforms" ADD CONSTRAINT "game_platforms_platform_id_platforms_id_fk" FOREIGN KEY ("platform_id") REFERENCES "public"."platforms"("id") ON DELETE cascade;
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_user_game_id_user_games_id_fk" FOREIGN KEY ("user_game_id") REFERENCES "public"."user_games"("id") ON DELETE cascade;
ALTER TABLE "play_sessions" ADD CONSTRAINT "play_sessions_user_game_id_user_games_id_fk" FOREIGN KEY ("user_game_id") REFERENCES "public"."user_games"("id") ON DELETE cascade;
ALTER TABLE "rating_history" ADD CONSTRAINT "rating_history_user_game_id_user_games_id_fk" FOREIGN KEY ("user_game_id") REFERENCES "public"."user_games"("id") ON DELETE cascade;
ALTER TABLE "status_history" ADD CONSTRAINT "status_history_user_game_id_user_games_id_fk" FOREIGN KEY ("user_game_id") REFERENCES "public"."user_games"("id") ON DELETE cascade;
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade;
ALTER TABLE "user_game_tags" ADD CONSTRAINT "user_game_tags_user_game_id_user_games_id_fk" FOREIGN KEY ("user_game_id") REFERENCES "public"."user_games"("id") ON DELETE cascade;
ALTER TABLE "user_game_tags" ADD CONSTRAINT "user_game_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade;
ALTER TABLE "user_games" ADD CONSTRAINT "user_games_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade;
ALTER TABLE "user_games" ADD CONSTRAINT "user_games_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE cascade;
ALTER TABLE "user_games" ADD CONSTRAINT "user_games_platform_id_platforms_id_fk" FOREIGN KEY ("platform_id") REFERENCES "public"."platforms"("id");

-- Indexes
CREATE UNIQUE INDEX "tags_user_id_name_idx" ON "tags" USING btree ("user_id","name");
CREATE UNIQUE INDEX "user_games_user_game_platform_idx" ON "user_games" USING btree ("user_id","game_id","platform_id");
CREATE INDEX "user_games_status_idx" ON "user_games" USING btree ("user_id","status","priority_rank");
CREATE INDEX "user_games_rating_idx" ON "user_games" USING btree ("user_id","rating");


-- ============================================================
-- SEED DATA — Platforms
-- ============================================================

INSERT INTO platforms (name, sort_order) VALUES
  ('PC', 1),
  ('Steam Deck', 2),
  ('PlayStation 5', 3),
  ('PlayStation 4', 4),
  ('Xbox Series X', 5),
  ('Xbox One', 6),
  ('Nintendo Switch', 7),
  ('Nintendo 3DS', 8),
  ('Mobile', 9)
ON CONFLICT (name) DO NOTHING;


-- ============================================================
-- SEED DATA — Genres
-- ============================================================

INSERT INTO genres (name, slug, color) VALUES
  ('Action',        'action',        '#ef4444'),
  ('Adventure',     'adventure',     '#f97316'),
  ('RPG',           'rpg',           '#a855f7'),
  ('Strategy',      'strategy',      '#3b82f6'),
  ('Simulation',    'simulation',    '#22c55e'),
  ('Puzzle',        'puzzle',        '#eab308'),
  ('Platformer',    'platformer',    '#f59e0b'),
  ('FPS',           'fps',           '#dc2626'),
  ('Horror',        'horror',        '#6b7280'),
  ('Racing',        'racing',        '#06b6d4'),
  ('Sports',        'sports',        '#84cc16'),
  ('Fighting',      'fighting',      '#f43f5e'),
  ('Roguelike',     'roguelike',     '#8b5cf6'),
  ('Metroidvania',  'metroidvania',  '#ec4899'),
  ('Visual Novel',  'visual-novel',  '#f472b6'),
  ('Indie',         'indie',         '#14b8a6'),
  ('Open World',    'open-world',    '#10b981'),
  ('Souls-like',    'souls-like',    '#78716c'),
  ('MMORPG',        'mmorpg',        '#6366f1'),
  ('Battle Royale', 'battle-royale', '#fb923c')
ON CONFLICT (slug) DO NOTHING;


-- ============================================================
-- ANALYTICS VIEWS
-- ============================================================

CREATE OR REPLACE VIEW v_library_stats AS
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

CREATE OR REPLACE VIEW v_genre_stats AS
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

CREATE OR REPLACE VIEW v_monthly_activity AS
SELECT
  user_id,
  DATE_TRUNC('month', COALESCE(completed_at, started_at)) AS month,
  COUNT(*) FILTER (WHERE completed_at IS NOT NULL) AS games_completed,
  COUNT(*) FILTER (WHERE started_at IS NOT NULL) AS games_started,
  SUM(playtime_mins) AS playtime_mins
FROM user_games
WHERE completed_at IS NOT NULL OR started_at IS NOT NULL
GROUP BY user_id, DATE_TRUNC('month', COALESCE(completed_at, started_at));
