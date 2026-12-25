import app from "./app";
import { env } from "./config/env";
import { pool } from "./database/mysql";

async function startServer() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
    console.log("Database connection pool ready");
  } finally {
    connection.release();
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });

  process.on("SIGTERM", () => {
    console.log("SIGTERM received. Closing server...");

    server.close(async () => {
      try {
        await pool.end();
        console.log("HTTP server and database pool closed");
        process.exit(0);
      } catch (err) {
        console.error("Error closing database pool:", err);
        process.exit(1);
      }
    });
  });
}

startServer().catch(async (err) => {
  console.error("Failed to connect to database. Server not started:", err);
  await pool.end().catch(() => {});
  process.exit(1);
});
