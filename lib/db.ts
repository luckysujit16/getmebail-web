// MySQL connection (server-side only). Settings come from .env.local; XAMPP default is root with no password.
import mysql from "mysql2/promise";

const globalForDb = globalThis as unknown as { gmbPool?: mysql.Pool };

// Reuse one pool across hot reloads in `next dev`.
export const pool =
  globalForDb.gmbPool ??
  mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? "root",
    password: process.env.DB_PASSWORD ?? "",
    database: process.env.DB_NAME ?? "getmebail",
    connectionLimit: 10,
    decimalNumbers: true,
  });

if (process.env.NODE_ENV !== "production") globalForDb.gmbPool = pool;
