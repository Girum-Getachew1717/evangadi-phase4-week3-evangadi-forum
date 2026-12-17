/**
 * ============================================================================
 * FILE: src/middleware/authentication.js
 * ============================================================================
 * WHAT THIS FILE DOES :
 *   Gatekeeper for protected routes. Before create-question / post-answer /
 *   AI coach endpoints run, this middleware checks the Bearer JWT.
 *   If valid → attaches req.user and calls next().
 *   If invalid → throws UnauthenticatedError (401).
 *
 * 
 *   “We protect mutating and private reads with JWT middleware so only
 *    logged-in users can post questions/answers or use AI helpers.”
 * ============================================================================
 */
// startup safty check
import jwt from "jsonwebtoken";
import { UnauthenticatedError } from "../errors/index.js";

const JWT_SECRET = process.env.JWT_SECRET;

// Fail fast at startup if secret was never configured
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is required");
}

/**
 * authenticateUser(req, res, next)
 * Express middleware used like:
 *   router.post("/", authenticateUser, validation, controller)
 *
 * Steps:
 * 1) Read Authorization header
 * 2) Require format: "Bearer <token>"
 * 3) jwt.verify the token
 * 4) Put { id, firstName, lastName } on req.user for controllers/services
 */ //runs on every protected HTTP request
export const authenticateUser = (req, res, next) => {
  const authHeader = req.headers.authorization; // when react sends an authenticated request, this header looks like:"Bearer eyJhbGciOi..."

  // No header or wrong scheme → not logged in
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new UnauthenticatedError("Authentication invalid");
  }

  // Split "Bearer eyJhbGciOi..." → take the token part
  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET); //checks the token against jwt_secret
    // Controllers use req.user.id as the logged-in user's primary key
    req.user = {
      id: payload.id,
      firstName: payload.firstName,
      lastName: payload.lastName,
    };
    next(); // continue to validation → controller
  } catch (error) {
    // Expired, tampered, or wrong secret
    throw new UnauthenticatedError("Authentication invalid");
  }
};
