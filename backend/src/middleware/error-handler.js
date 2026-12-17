/**
 * ============================================================================
 * FILE: src/middleware/error-handler.js
 * ============================================================================
 * WHAT THIS FILE DOES 
 *   Express error middleware (4 args: err, req, res, next).
 *   Catches thrown errors from anywhere in the request pipeline and
 *   returns a consistent JSON body: { msg: "..." }.
 *
 * WHY CENTRALIZE ERRORS?
 *   Controllers stay clean (throw and forget). One place decides status codes.
 * ============================================================================
 */

import { StatusCodes } from "http-status-codes";

/**
 * errorHandler(err, req, res, next)
 * - Uses err.statusCode if we threw a CustomAPIError
 * - Otherwise defaults to 500 Internal Server Error
 * - Special case: MySQL ER_DUP_ENTRY (unique constraint) → 400 with a clear message
 */
export const errorHandler = (err, req, res, next) => { // in express having err as the very 1st parameter is the special signature that tells express(only run this fun. when an error is thrown)
  let customError = { // builds default error object
    statusCode: err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR,
    msg: err.message || "Something went wrong try again later",
  };

  // e.g. duplicate email unique index
  if (err?.code === "ER_DUP_ENTRY") {
    customError.statusCode = StatusCodes.BAD_REQUEST;
    customError.msg = "Duplicate value entered for a unique field";
  }

  return res.status(customError.statusCode).json({ msg: customError.msg });// Sends the final http status code and consistent JSON object back to the react frontend so our frontend always knows how to read error messages
};
