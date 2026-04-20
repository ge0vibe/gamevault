import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { platforms, genres } from "./schema";

const client = postgres(process.env.DATABASE_URL!);
const db = drizzle(client);

const PLATFORMS = [
  { name: "PC", sortOrder: 1 },
  { name: "Steam Deck", sortOrder: 2 },
  { name: "PlayStation 5", sortOrder: 3 },
  { name: "PlayStation 4", sortOrder: 4 },
  { name: "Xbox Series X", sortOrder: 5 },
  { name: "Xbox One", sortOrder: 6 },
  { name: "Nintendo Switch", sortOrder: 7 },
  { name: "Nintendo 3DS", sortOrder: 8 },
  { name: "Mobile", sortOrder: 9 },
];

const GENRES = [
  { name: "Action", slug: "action", color: "#ef4444" },
  { name: "Adventure", slug: "adventure", color: "#f97316" },
  { name: "RPG", slug: "rpg", color: "#a855f7" },
  { name: "Strategy", slug: "strategy", color: "#3b82f6" },
  { name: "Simulation", slug: "simulation", color: "#22c55e" },
  { name: "Puzzle", slug: "puzzle", color: "#eab308" },
  { name: "Platformer", slug: "platformer", color: "#f59e0b" },
  { name: "FPS", slug: "fps", color: "#dc2626" },
  { name: "Horror", slug: "horror", color: "#6b7280" },
  { name: "Racing", slug: "racing", color: "#06b6d4" },
  { name: "Sports", slug: "sports", color: "#84cc16" },
  { name: "Fighting", slug: "fighting", color: "#f43f5e" },
  { name: "Roguelike", slug: "roguelike", color: "#8b5cf6" },
  { name: "Metroidvania", slug: "metroidvania", color: "#ec4899" },
  { name: "Visual Novel", slug: "visual-novel", color: "#f472b6" },
  { name: "Indie", slug: "indie", color: "#14b8a6" },
  { name: "Open World", slug: "open-world", color: "#10b981" },
  { name: "Souls-like", slug: "souls-like", color: "#78716c" },
  { name: "MMORPG", slug: "mmorpg", color: "#6366f1" },
  { name: "Battle Royale", slug: "battle-royale", color: "#fb923c" },
];

async function seed() {
  console.log("Seeding platforms...");
  await db
    .insert(platforms)
    .values(PLATFORMS)
    .onConflictDoNothing({ target: platforms.name });

  console.log("Seeding genres...");
  await db
    .insert(genres)
    .values(GENRES)
    .onConflictDoNothing({ target: genres.slug });

  console.log("Seed complete.");
  await client.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
