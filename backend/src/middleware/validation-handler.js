/**
 * ============================================================================
 * FILE: src/middleware/validation-handler.js
 * ============================================================================
 * WHAT THIS FILE DOES :
 *   Runs AFTER express-validator rules on a route.
 *   If any rule failed, we throw BadRequestError with the FIRST error message
 *   so the client gets one clear msg (not a huge array).
 *
 * TYPICAL ROUTE ORDER:
 *   authenticateUser → [...field validators] → validationErrorHandler → controller
 * ============================================================================
 */

import { validationResult } from "express-validator";
import { BadRequestError } from "../errors/index.js";

/**
 * validationErrorHandler(req, res, next)
 * Reads results that express-validator stored on the request.
 * Empty errors → next(). Otherwise → 400 with first message.
 */
export const validationErrorHandler = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    throw new BadRequestError(errors.array()[0].msg);// throwing this error immediately skips the controller and jumps straight to error-handler.js
  }

  next(); //if error is empty (every rule passed) lets the request move forward into the controller
};
