import mysql from "mysql2/promise";
import fs from "node:fs";
import { env } from "../config/env";

export const pool = mysql.createPool({
  host: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  user: env.DATABASE_USER,
  password: env.DATABASE_PASSWORD,
  database: env.DATABASE_NAME,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  ...(env.DATABASE_SSL_CA
    ? {
        ssl: {
          ca: fs.readFileSync(env.DATABASE_SSL_CA, "utf8"),
          rejectUnauthorized: true,
        },
      }
    : {}),
});
