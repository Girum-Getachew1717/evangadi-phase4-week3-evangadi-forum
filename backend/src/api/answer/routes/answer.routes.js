import express from "express";
import {
  createAnswerController,
  deleteAnswerController,
  getAnswersController,
  getSingleAnswerController,
  updateAnswerController,
} from "../controller/answer.controller.js";
import {
  answerIdValidation,
  createAnswerValidation,
  getAnswersValidation,
  updateAnswerValidation,
} from "../validations/answer.validation.js";
import { authenticateUser } from "../../../middleware/authentication.js";

const router = express.Router();

router.post(
  "/",
  authenticateUser,
  createAnswerValidation,
  createAnswerController,
);

router.get("/", getAnswersValidation, getAnswersController);

router.get("/:answerId", answerIdValidation, getSingleAnswerController);

router.patch(
  "/:answerId",
  authenticateUser,
  updateAnswerValidation,
  updateAnswerController,
);

router.delete(
  "/:answerId",
  authenticateUser,
  answerIdValidation,
  deleteAnswerController,
);

export default router;
