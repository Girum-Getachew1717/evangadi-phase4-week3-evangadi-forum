/**
 * ============================================================================
 * FILE: src/errors/index.js  (custom error classes)
 * ============================================================================
 * WHAT THIS FILE DOES :
 *   Instead of returning random status codes everywhere, services THROW
 *   typed errors. The global errorHandler reads `err.statusCode` and
 *   sends a clean JSON error to the client.
 *
 * HOW TO EXPLAIN THE PATTERN:
 *   throw new BadRequestError("...")     → 400
 *   throw new UnauthenticatedError("...") → 401
 *   throw new NotFoundError("...")        → 404
 *   throw new ServiceUnavailableError("...") → 503 (e.g. Gemini key missing)
 * ============================================================================
 */

import { StatusCodes } from "http-status-codes";

/**
 * CustomAPIError — base class for all our API errors.
 * Extends built-in Error so we keep .message and stack traces.
 */
export class CustomAPIError extends Error {
  constructor(message) {
    super(message);
  }
}

/**
 * BadRequestError — 400
 * Client sent invalid data (validation failed, duplicate email, self-answer, etc.)
 */
export class BadRequestError extends CustomAPIError {
  constructor(message) {
    super(message);
    this.statusCode = StatusCodes.BAD_REQUEST;
  }
}

/**
 * NotFoundError — 404
 * Resource does not exist (question hash not found, etc.)
 */
export class NotFoundError extends CustomAPIError {
  constructor(message) {
    super(message);
    this.statusCode = StatusCodes.NOT_FOUND;
  }
}

/**
 * UnauthenticatedError — 401
 * Missing/invalid/expired JWT, or wrong login password.
 */
export class UnauthenticatedError extends CustomAPIError {
  constructor(message) {
    super(message);
    this.statusCode = StatusCodes.UNAUTHORIZED;
  }
}

/**
 * ServiceUnavailableError — 503
 * Our server is fine, but a dependency is not (Gemini API key placeholder,
 * external AI down, etc.). Frontend can show “AI temporarily unavailable”.
 */
export class ServiceUnavailableError extends CustomAPIError {
  constructor(message) {
    super(message);
    this.statusCode = StatusCodes.SERVICE_UNAVAILABLE;
  }
}
