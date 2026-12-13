import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { neon } from "@neondatabase/serverless";
import { config } from "dotenv";

const apiDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
config({ path: resolve(apiDirectory, ".env") });

const applicationTables = [
  "album_artists",
  "album_tracks",
  "albums",
  "artists",
  "liked_songs",
  "listening_history",
  "pinned_playlists",
  "playlist_tracks",
  "playlists",
  "saved_albums",
  "saved_artists",
  "song_artists",
  "song_sources",
  "songs",
  "user_profiles",
  "user_settings",
];

const dropOrder = [
  "pinned_playlists",
  "playlist_tracks",
  "liked_songs",
  "listening_history",
  "saved_albums",
  "saved_artists",
  "song_artists",
  "album_artists",
  "album_tracks",
  "song_sources",
  "playlists",
  "songs",
  "albums",
  "artists",
  "user_profiles",
  "user_settings",
];

function splitSqlStatements(sqlText) {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run db:fresh.");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("db:fresh is disabled when NODE_ENV=production.");
  }

  const database = new URL(databaseUrl);
  if (!database.hostname.toLowerCase().endsWith(".neon.tech")) {
    throw new Error("db:fresh only accepts a Neon DATABASE_URL.");
  }
  const databaseName = decodeURIComponent(database.pathname.replace(/^\/+/, ""));
  if (!databaseName) {
    throw new Error("DATABASE_URL must include a database name.");
  }

  const baselinePath = resolve(
    apiDirectory,
    "src/database/migrations/0000_initial_schema.sql",
  );
  const baselineSql = await readFile(baselinePath, "utf8");
  const createStatements = splitSqlStatements(baselineSql);
  const baselineTables = [...baselineSql.matchAll(/^CREATE TABLE "([^"]+)"/gm)]
    .map((match) => match[1])
    .sort();
  if (JSON.stringify(baselineTables) !== JSON.stringify([...applicationTables].sort())) {
    throw new Error(
      "The baseline migration does not match the db:fresh application table allowlist.",
    );
  }

  const dropStatements = dropOrder.map(
    (table) => `DROP TABLE IF EXISTS public."${table}"`,
  );

  if (process.argv.includes("--dry-run")) {
    console.log(`Neon database: ${databaseName}`);
    console.log(`Will drop and recreate ${applicationTables.length} public app tables:`);
    console.log(dropOrder.map((table) => `  - ${table}`).join("\n"));
    console.log(`Baseline statements to apply: ${createStatements.length}`);
    console.log("No database changes were made.");
    return;
  }

  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error(
      "db:fresh requires an interactive terminal. Use --dry-run to inspect the target.",
    );
  }

  console.warn(
    `WARNING: this permanently deletes data in ${applicationTables.length} public application tables on Neon database "${databaseName}".`,
  );
  console.warn(
    "Neon Auth tables and other tables are not targeted. Object-storage files are not removed.",
  );
  const terminal = createInterface({ input: stdin, output: stdout });
  let confirmation;
  try {
    confirmation = await terminal.question(
      `Type the database name "${databaseName}" to continue: `,
    );
  } finally {
    terminal.close();
  }
  if (confirmation !== databaseName) {
    console.log("Confirmation did not match. No database changes were made.");
    return;
  }

  const sql = neon(databaseUrl);
  const statements = [
    "SET LOCAL search_path TO public",
    ...dropStatements,
    ...createStatements,
  ];
  await sql.transaction(statements.map((statement) => sql(statement)));
  console.log(
    `Fresh reset completed for ${databaseName}; ${applicationTables.length} application tables were recreated.`,
  );
}

main().catch((error) => {
  console.error(
    "db:fresh failed:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
});
