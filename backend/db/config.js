
 /*
 * WHY A POOL?
 *   Many users hit the API at once. A pool keeps up to `connectionLimit`
 *   ready connections and hands them out as needed.
 * ============================================================================
 */

import mysql from "mysql2/promise";

/**
 * createPool — shared pool used by the whole backend.
 * Credentials come from .env (MAMP defaults: root/root, DB ai-powered-forum).
 */
const db = mysql.createPool({
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASS || "root",
  database: process.env.DB_NAME || "ai-powered-forum",
  waitForConnections: true, // queue waits if all connections are busy
  connectionLimit: 10, // max simultaneous connections in the pool
});

/**
 * ensureParams(params)
 * Guarantees we always pass an array/object of bind parameters to mysql2.
 * If the caller forgot params, we use [] so execute() still works.
 */ 
const ensureParams = (params) => {
  if (params === undefined || params === null) {
    return [];
  }
  if (Array.isArray(params) || typeof params === "object") {
    return params;
  }
  throw new Error("SQL parameters must be an array or object");
};

/**
 * safeExecute(sql, params)
 * THE helper every service uses for SQL.
 *
 * Example:
 *   await safeExecute("SELECT * FROM users WHERE email = ?", [email]);
 *
 * - Validates the SQL string is non-empty
 * - Binds params safely (prevents SQL injection)
 * - Returns only the result rows/result set (not the raw [rows, fields] tuple)
 */
export const safeExecute = async (sql, params) => {
  if (typeof sql !== "string" || sql.trim().length === 0) {
    throw new Error("SQL query must be a non-empty string");
  }

  const safeParams = ensureParams(params);
  // db.execute returns [result, fields]; we only need result
  const [result] = await db.execute(sql, safeParams);
  return result;
};

// Default export = the pool itself (index.js uses db.getConnection() for health)
export default db;
