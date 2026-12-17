
// Loads .env into process.env (PORT, DB_*, JWT_SECRET, GEMINI_API_KEY, etc.)
import "dotenv/config";
import express from "express";
import cors from "cors";
import db from "./db/config.js";
import { errorHandler } from "./src/middleware/error-handler.js";
import { mainRouter } from "./src/api/routes.js";

// Create the Express sever instance
const app = express();

// Port comes from .env; fall back to 3777 if missing
const port = process.env.PORT || 3777;

// ---------- GLOBAL MIDDLEWARE (runs on every request) ----------
// cors() = allow the frontend (different origin) to call this API
app.use(cors());
// express.json() = parse JSON request bodies into req.body
app.use(express.json());
// parse form-urlencoded bodies (HTML forms / some clients)
app.use(express.urlencoded({ extended: true }));

/**
 * GET /
 * Friendly root so opening http://localhost:3777/ in a browser
 * does not show Express "Cannot GET /" (VS Code labels that as Error).
 */
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Evangadi Forum API is running.",
    health: "/health",
    api: "/api",
    frontend: "http://localhost:5173",
  });
});

/**
 * GET /health
 * Simple “is the server alive?” check — does not hit the DB.
 * Useful to prove the process is running before testing auth/questions.
 */ // routes and error handling
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date() });
});

/**
 * Mount all feature routers under /api
 * Examples:
 *   /api/auth/register
 *   /api/questions
 *   /api/answers
 */ // connects all your main feature routes from src/api/routes.js
app.use("/api", mainRouter);

/**
 * Central error middleware — MUST be registered after routes.
 * Controllers/services throw CustomAPIError subclasses; this turns them
 * into JSON { msg } with the right HTTP status code.
 */
app.use(errorHandler);

/**
 * startServer()
 * 1) Borrow one connection from the MySQL pool to prove DB is reachable
 * 2) Release that connection back to the pool
 * 3) Start listening for HTTP requests
 * If MySQL is down (MAMP off), we log the error and do not pretend success.
 */
async function startServer() {
  try {
    const connection = await db.getConnection();//borrows a connection from mysql 
    console.log("Database connected");
    connection.release();

    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  } catch (error) {
    console.error(error.message);
  }
}

// Kick off the server when this file is run with: node index.js  (or npm start)
startServer();
