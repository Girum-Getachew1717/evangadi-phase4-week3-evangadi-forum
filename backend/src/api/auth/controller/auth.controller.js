/**
 * ============================================================================
 * FILE: auth/controller/auth.controller.js
 * ============================================================================
 * WHAT THIS FILE DOES:
 *   Controllers are the “HTTP layer”. They:
 *     1) Pull data from req.body / req.user
 *     2) Call the service (business logic)
 *     3) Send the HTTP status + JSON response
 *   They do NOT talk to MySQL directly — that is the service’s job.
 * ============================================================================
 */

import { StatusCodes } from "http-status-codes";
import { loginService, registerService } from "../service/auth.service.js";

/**
 * register — POST /api/auth/register
 * Creates a new user. Returns 201 CREATED with the new user (no password).
 * On error, next(error) sends it to the global errorHandler.
 */
export const register = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password } = req.body;
    const newUser = await registerService({
      firstName,
      lastName,
      email,
      password,
    });

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: "User registered successfully.",
      user: newUser,
    });
  } catch (error) {//if registerService throws an error (like " user already exists")
    next(error); // pass that error straight to error-handler.js
  }
};

/**
 * login — POST /api/auth/login
 * Verifies credentials. Returns 200 + user object + JWT token.
 * Frontend stores the token and sends it on later requests.
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const authResult = await loginService({ email, password });

    res.status(StatusCodes.OK).json({
      success: true,
      message: "Login successful.",
      user: authResult.user,
      token: authResult.token,// the JWT badge react saves in localStorage
    });
  } catch (error) {
    next(error);
  }
};

/**
 * checkAuth — GET /api/auth/check
 * Runs AFTER authenticateUser middleware.
 * If we reached here, the JWT was valid — return req.user to the client.
 * Used by the frontend to restore session on page refresh.
 */
export const checkAuth = async (req, res) => {
  res.status(StatusCodes.OK).json({
    success: true,
    user: req.user,
  });
};


