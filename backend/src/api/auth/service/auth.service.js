/**
 * ============================================================================
 * FILE: auth/service/auth.service.js
 * ============================================================================
 * WHAT THIS FILE DOES:
 *   Business logic for authentication.
 *   - Never store plain-text passwords (bcrypt hash only)
 *   - Reject duplicate emails
 *   - On login, compare password with hash, then create JWT
 *
 * 
 *   1) bcrypt.hash + salt so rainbow tables fail
 *   2) Same error message for “bad email” and “bad password” (no user enumeration)
 *   3) SQL uses ? placeholders via safeExecute
 * ============================================================================
 */

import bcrypt from "bcryptjs"; //scrambles plain-text passwords into irreversible hashes before saving them in MYSQL
import { safeExecute } from "../../../../db/config.js";
import { BadRequestError, UnauthenticatedError } from "../../../errors/index.js"; //our custom errors(400, 401)
import { createJWT } from "../../../utils/jwt.js"; 

/**
 * normalizeEmail(email)
 * Trim + lowercase so "User@Mail.com" and "user@mail.com" are the same account.
 */
const normalizeEmail = (email) => String(email).trim().toLowerCase();

/**
 * checkUserExists(email)
 * Returns true if that email is already in the users table.
 */
const checkUserExists = async (email) => {
  const rows = await safeExecute(
    "SELECT user_id FROM users WHERE email = ? LIMIT 1",
    [email]
  );
  return rows.length > 0;//true: at least one user already has that email
};

/**
 * registerService({ firstName, lastName, email, password })
 * Steps:
 *   1) Normalize email
 *   2) Block if email already registered
 *   3) Hash password with bcrypt (salt rounds = 10)
 *   4) INSERT into users
 *   5) Return safe user fields (never return password_hash)
 */
export const registerService = async ({ firstName, lastName, email, password }) => {
  const normalizedEmail = normalizeEmail(email);

  const userExists = await checkUserExists(normalizedEmail);
  if (userExists) {
    throw new BadRequestError("User already exists with this email.");
  }

  // salt makes identical passwords hash differently per user
  const salt = await bcrypt.genSalt(10); // generates a random cryptographic salt
  const passwordHash = await bcrypt.hash(password, salt); //scarmbles the password

  const sql =
    "INSERT INTO users (first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?)";

  try {   
    const result = await safeExecute(sql, [
      firstName,
      lastName,
      normalizedEmail,
      passwordHash,
    ]);

    return {
      id: result.insertId,
      firstName: firstName,
      lastName: lastName,
      email: normalizedEmail,
    };
  } catch (error) {
    // Race condition: two registers at once for same email
    if (error?.code === "ER_DUP_ENTRY") {
      throw new BadRequestError("User already exists with this email.");
    }
    throw error;
  }
};

/**
 * loginService({ email, password })
 * Steps:
 *   1) Find user by email
 *   2) bcrypt.compare(plainPassword, storedHash)
 *   3) If match → createJWT with { id, firstName, lastName }
 *   4) Return { user, token }
 */
export const loginService = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const sql =
    "SELECT user_id, first_name, last_name, email, password_hash FROM users WHERE email = ? LIMIT 1";
  const rows = await safeExecute(sql, [normalizedEmail]);

  if (!rows.length) { // no user found 
    throw new UnauthenticatedError("Invalid email or password");
  }

  const user = rows[0];
  const isMatch = await bcrypt.compare(password, user.password_hash);

  if (!isMatch) {
    throw new UnauthenticatedError("Invalid email or password");
  }

  const token = createJWT({
    id: user.user_id,
    firstName: user.first_name,
    lastName: user.last_name,
  });

  return {
    user: {
      id: user.user_id,
      firstName: user.first_name,
      lastName: user.last_name,
      email: user.email,
    },
    token,
  };
};
