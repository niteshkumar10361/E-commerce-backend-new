import fs from "node:fs/promises";
import pg from "pg";

const { Pool } = pg;

export function createPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required");
  }

  return new Pool({ connectionString: process.env.DATABASE_URL });
}

export async function initializeDatabase(pool) {
  const schema = await fs.readFile(
    new URL("../database/schema.sql", import.meta.url),
    "utf8",
  );
  await pool.query(schema);
}
