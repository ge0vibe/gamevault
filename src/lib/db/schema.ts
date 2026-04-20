import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  date,
  timestamp,
  decimal,
  uniqueIndex,
  index,
  primaryKey,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ============================================================
// ENUMS
// ============================================================

export const gameStatusEnum = pgEnum("game_status", [
  "backlog",
  "up_next",
  "playing",
  "completed",
  "dropped",
  "on_hold",
  "wishlist",
]);

// ============================================================
// USERS
// ============================================================

export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").unique().notNull(),
  username: text("username").unique(),
  avatarUrl: text("avatar_url"),
  steamId: text("steam_id").unique(),
  timezone: text("timezone").default("UTC"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  userGames: many(userGames),
  tags: many(tags),
}));

// ============================================================
// PLATFORMS
// ============================================================

export const platforms = pgTable("platforms", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").unique().notNull(),
  iconUrl: text("icon_url"),
  sortOrder: integer("sort_order").default(0),
});

export const platformsRelations = relations(platforms, ({ many }) => ({
  gamePlatforms: many(gamePlatforms),
  userGames: many(userGames),
}));

// ============================================================
// GENRES
// ============================================================

export const genres = pgTable("genres", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").unique().notNull(),
  slug: text("slug").unique().notNull(),
  color: text("color"),
});

export const genresRelations = relations(genres, ({ many }) => ({
  gameGenres: many(gameGenres),
}));

// ============================================================
// GAMES
// ============================================================

export const games = pgTable("games", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  slug: text("slug").unique().notNull(),
  coverUrl: text("cover_url"),
  bannerUrl: text("banner_url"),
  description: text("description"),
  releaseDate: date("release_date"),
  developer: text("developer"),
  publisher: text("publisher"),
  steamAppId: integer("steam_app_id").unique(),
  igdbId: integer("igdb_id").unique(),
  metacritic: integer("metacritic"),
  avgPlaytime: integer("avg_playtime"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const gamesRelations = relations(games, ({ many }) => ({
  userGames: many(userGames),
  gameGenres: many(gameGenres),
  gamePlatforms: many(gamePlatforms),
}));

// ============================================================
// TAGS (user-defined)
// ============================================================

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    name: text("name").notNull(),
    color: text("color"),
  },
  (t) => [uniqueIndex("tags_user_id_name_idx").on(t.userId, t.name)]
);

export const tagsRelations = relations(tags, ({ one, many }) => ({
  user: one(users, { fields: [tags.userId], references: [users.id] }),
  userGameTags: many(userGameTags),
}));

// ============================================================
// USER_GAMES (central table)
// ============================================================

export const userGames = pgTable(
  "user_games",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    userId: uuid("user_id")
      .references(() => users.id, { onDelete: "cascade" })
      .notNull(),
    gameId: uuid("game_id")
      .references(() => games.id, { onDelete: "cascade" })
      .notNull(),
    status: gameStatusEnum("status").default("backlog"),
    priorityRank: integer("priority_rank"),
    rating: decimal("rating", { precision: 3, scale: 1 }),
    playtimeMins: integer("playtime_mins").default(0),
    completionPct: integer("completion_pct"),
    startedAt: date("started_at"),
    completedAt: date("completed_at"),
    droppedAt: date("dropped_at"),
    platformId: uuid("platform_id").references(() => platforms.id),
    isFavorite: boolean("is_favorite").default(false),
    isReplay: boolean("is_replay").default(false),
    replayOf: uuid("replay_of"),
    notesSummary: text("notes_summary"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [
    uniqueIndex("user_games_user_game_platform_idx").on(
      t.userId,
      t.gameId,
      t.platformId
    ),
    index("user_games_status_idx").on(t.userId, t.status, t.priorityRank),
    index("user_games_rating_idx").on(t.userId, t.rating),
  ]
);

export const userGamesRelations = relations(userGames, ({ one, many }) => ({
  user: one(users, { fields: [userGames.userId], references: [users.id] }),
  game: one(games, { fields: [userGames.gameId], references: [games.id] }),
  platform: one(platforms, {
    fields: [userGames.platformId],
    references: [platforms.id],
  }),
  originalPlaythrough: one(userGames, {
    fields: [userGames.replayOf],
    references: [userGames.id],
    relationName: "replay",
  }),
  replays: many(userGames, { relationName: "replay" }),
  journalEntries: many(journalEntries),
  playSessions: many(playSessions),
  statusHistory: many(statusHistory),
  ratingHistory: many(ratingHistory),
  userGameTags: many(userGameTags),
}));

// ============================================================
// JOURNAL ENTRIES
// ============================================================

export const journalEntries = pgTable("journal_entries", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userGameId: uuid("user_game_id")
    .references(() => userGames.id, { onDelete: "cascade" })
    .notNull(),
  content: text("content").notNull(),
  mood: text("mood"),
  spoiler: boolean("spoiler").default(false),
  hoursAtTime: integer("hours_at_time"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const journalEntriesRelations = relations(journalEntries, ({ one }) => ({
  userGame: one(userGames, {
    fields: [journalEntries.userGameId],
    references: [userGames.id],
  }),
}));

// ============================================================
// PLAY SESSIONS (Phase 2+, schema defined now)
// ============================================================

export const playSessions = pgTable("play_sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userGameId: uuid("user_game_id")
    .references(() => userGames.id, { onDelete: "cascade" })
    .notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  durationMins: integer("duration_mins"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const playSessionsRelations = relations(playSessions, ({ one }) => ({
  userGame: one(userGames, {
    fields: [playSessions.userGameId],
    references: [userGames.id],
  }),
}));

// ============================================================
// STATUS HISTORY
// ============================================================

export const statusHistory = pgTable("status_history", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userGameId: uuid("user_game_id")
    .references(() => userGames.id, { onDelete: "cascade" })
    .notNull(),
  fromStatus: gameStatusEnum("from_status"),
  toStatus: gameStatusEnum("to_status").notNull(),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow(),
});

export const statusHistoryRelations = relations(statusHistory, ({ one }) => ({
  userGame: one(userGames, {
    fields: [statusHistory.userGameId],
    references: [userGames.id],
  }),
}));

// ============================================================
// RATING HISTORY
// ============================================================

export const ratingHistory = pgTable("rating_history", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userGameId: uuid("user_game_id")
    .references(() => userGames.id, { onDelete: "cascade" })
    .notNull(),
  oldRating: decimal("old_rating", { precision: 3, scale: 1 }),
  newRating: decimal("new_rating", { precision: 3, scale: 1 }),
  changedAt: timestamp("changed_at", { withTimezone: true }).defaultNow(),
});

export const ratingHistoryRelations = relations(ratingHistory, ({ one }) => ({
  userGame: one(userGames, {
    fields: [ratingHistory.userGameId],
    references: [userGames.id],
  }),
}));

// ============================================================
// JUNCTION TABLES
// ============================================================

export const gameGenres = pgTable(
  "game_genres",
  {
    gameId: uuid("game_id")
      .references(() => games.id, { onDelete: "cascade" })
      .notNull(),
    genreId: uuid("genre_id")
      .references(() => genres.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.genreId] })]
);

export const gameGenresRelations = relations(gameGenres, ({ one }) => ({
  game: one(games, { fields: [gameGenres.gameId], references: [games.id] }),
  genre: one(genres, { fields: [gameGenres.genreId], references: [genres.id] }),
}));

export const gamePlatforms = pgTable(
  "game_platforms",
  {
    gameId: uuid("game_id")
      .references(() => games.id, { onDelete: "cascade" })
      .notNull(),
    platformId: uuid("platform_id")
      .references(() => platforms.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.gameId, t.platformId] })]
);

export const gamePlatformsRelations = relations(gamePlatforms, ({ one }) => ({
  game: one(games, { fields: [gamePlatforms.gameId], references: [games.id] }),
  platform: one(platforms, {
    fields: [gamePlatforms.platformId],
    references: [platforms.id],
  }),
}));

export const userGameTags = pgTable(
  "user_game_tags",
  {
    userGameId: uuid("user_game_id")
      .references(() => userGames.id, { onDelete: "cascade" })
      .notNull(),
    tagId: uuid("tag_id")
      .references(() => tags.id, { onDelete: "cascade" })
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userGameId, t.tagId] })]
);

export const userGameTagsRelations = relations(userGameTags, ({ one }) => ({
  userGame: one(userGames, {
    fields: [userGameTags.userGameId],
    references: [userGames.id],
  }),
  tag: one(tags, { fields: [userGameTags.tagId], references: [tags.id] }),
}));

// ============================================================
// TYPE EXPORTS
// ============================================================

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Game = typeof games.$inferSelect;
export type NewGame = typeof games.$inferInsert;
export type Platform = typeof platforms.$inferSelect;
export type Genre = typeof genres.$inferSelect;
export type Tag = typeof tags.$inferSelect;
export type UserGame = typeof userGames.$inferSelect;
export type NewUserGame = typeof userGames.$inferInsert;
export type JournalEntry = typeof journalEntries.$inferSelect;
export type NewJournalEntry = typeof journalEntries.$inferInsert;
export type StatusHistory = typeof statusHistory.$inferSelect;
export type RatingHistory = typeof ratingHistory.$inferSelect;
export type GameStatus = (typeof gameStatusEnum.enumValues)[number];
