import "dotenv/config";
import { createApp } from "./app.js";
import { createPool, initializeDatabase } from "./db.js";

const pool = createPool();
const app = createApp(pool);
const port = Number(process.env.PORT) || 3000;

await initializeDatabase(pool);

const server = app.listen(port, () => {
  console.log(`E-commerce API listening on port ${port}`);
});

async function shutdown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
