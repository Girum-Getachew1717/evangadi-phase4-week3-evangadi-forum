/**
 * ============================================================================
 * FILE: auth/validations/auth.validation.js
 * ============================================================================
 * WHAT THIS FILE DOES:
 *   Input validation rules using express-validator BEFORE the controller runs.
 *   Bad input never reaches the database layer.
 *
 * Each array is a list of middleware:
 *   body("field").rule()...  then finally validationErrorHandler
 * ============================================================================
 */

import { body } from "express-validator";
import { validationErrorHandler } from "../../../middleware/validation-handler.js";

/**
 * registerValidation — rules for POST /api/auth/register
 * - firstName / lastName: required, string, min 3 chars
 * - email: required, valid email format, normalized
 * - password: required, min 8 characters
 */
export const registerValidation = [
  body("firstName")
    .notEmpty()
    .withMessage("First name is required.")
    .isString()
    .withMessage("First name must be a string")
    .isLength({ min: 3 })
    .withMessage("First name must be at least 3 characters long"),
  body("lastName")
    .notEmpty()
    .withMessage("Last name is required.")
    .isString()
    .withMessage("Last name must be a string")
    .isLength({ min: 3 })
    .withMessage("Last name must be at least 3 characters long"),
  body("email")
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("A valid email address is required")
    .normalizeEmail(),
  body("password")
    .notEmpty()
    .withMessage("Password is required")
    .isLength({ min: 8 })
    .withMessage("Password must be at least 8 characters long"),
  validationErrorHandler, // after express-validator checks all 4 fields above, validationErrorHandler inspects the results. if any rule faild, it stop the request right here, if all passed, it calls next() to enter the register controller
];

/**
 * loginValidation — rules for POST /api/auth/login
 * Only checks that email looks valid and password was provided.
 * (We do not reveal whether the email exists at validation time.)
 */
export const loginValidation = [
  body("email")
    .notEmpty()
    .withMessage("Email is required")
    .isEmail()
    .withMessage("A valid email address is required")
    .normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
  validationErrorHandler, // 
];
