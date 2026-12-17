/**
 * ============================================================================
 * FILE: src/utils/jwt.js  (JWT create / verify helpers)
 * ============================================================================
 * WHAT THIS FILE DOES :
 *   After login/register we do NOT store sessions on the server.
 *   We sign a JSON Web Token that the client sends back as:
 *     Authorization: Bearer <token>
 *   The token payload carries who the user is: { id, firstName, lastName }.
 * ============================================================================
 */

import jwt from "jsonwebtoken"; 

/**
 * createJWT({ id, firstName, lastName })
 * Signs a token with JWT_SECRET from .env.
 * expiresIn (e.g. "1d") means the token stops working after that time.
 * Called from auth.service after a successful login (and sometimes register).
 */
export const createJWT = ({ id, firstName, lastName }) => { //called by auth/service.js,  
  return jwt.sign({ id, firstName, lastName }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });
};

/**
 * verifyJWT(token)
 * Checks signature + expiry. Returns the decoded payload if valid.
 * Throws if the token is fake or expired (middleware turns that into 401).
 */
export const verifyJWT = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};
