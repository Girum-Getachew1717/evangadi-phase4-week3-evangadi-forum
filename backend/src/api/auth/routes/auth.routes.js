/*
 * ============================================================================
 * FILE: auth/routes/auth.routes.js
 * ============================================================================
 * WHAT THIS FILE DOES:
 *   Declares Auth HTTP endpoints and the middleware chain for each.
 *   Mounted at /api/auth by mainRouter.
 *
 * ENDPOINTS:
 *   POST /api/auth/register  → create account
 *   POST /api/auth/login     → get JWT
 *   GET  /api/auth/check     → “am I still logged in?” (needs Bearer token)
 *
 * LAYER PATTERN (every feature uses this):
 *   routes → validations → controller → service → database
 * ============================================================================
 */

import { Router } from "express";
import { checkAuth, login, register } from "../controller/auth.controller.js";
import {
  loginValidation,
  registerValidation,
} from "../validations/auth.validation.js";
import { authenticateUser } from "../../../middleware/authentication.js";

const router = Router();// creats the router instance

// Public: anyone can register (No authenticateUser)
router.post("/register", registerValidation, register);

// Public: login returns JWT if email/password match(anyone can attempt to login)
router.post("/login", loginValidation, login);

// Private: must send Authorization: Bearer <token>
// authenticateUser sets req.user; checkAuth echoes it back
router.get("/check", authenticateUser, checkAuth);

export default router; // exports this router so src/api/routes.js can connect it to /api/auth
