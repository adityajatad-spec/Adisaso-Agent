import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pool from "./pool.js";

const MIGRATIONS_DIR = new URL("migrations", import.meta.url).pathname;

async function migrate() {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  if (files.length === 0) {
    console.log("[migrate] No migration files found.");
    await pool.end();
    return;
  }

  for (const file of files) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, "utf-8");
    console.log(`[migrate] Running ${file} …`);
    await pool.query(sql);
    console.log(`[migrate] ${file} – done.`);
  }

  console.log("[migrate] All migrations applied successfully.");
  await pool.end();
}

migrate().catch((err) => {
  console.error("[migrate] Failed:", err);
  process.exit(1);
});
