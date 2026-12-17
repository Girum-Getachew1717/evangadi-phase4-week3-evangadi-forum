
 /* URL MAP:
 *   /api/auth/*       → register, login, check user
 *   /api/questions/*  → CRUD-ish questions + AI draft-coach / answer-fit
 *   /api/answers/*    → post an answer
 * ============================================================================
 */

import express from "express";
import answersRoutes from "./answer/routes/answer.routes.js";
import authRoutes from "./auth/routes/auth.routes.js";
import questionsRoutes from "./question/routes/question.routes.js";
import ragRoutes from "./rag/routes/rag.routes.js";

// Fresh router that will be mounted at /api in index.js
export const mainRouter = express.Router();

// Auth feature (Milestone 1)..... Handles user registration, login, and checking who is currently logged in.
mainRouter.use("/auth", authRoutes);

// Questions + AI helpers (Milestone 2).... handles creating, listing, searching, and viewing questions(plus AI helper like draft coach and answer-fit)
mainRouter.use("/questions", questionsRoutes);

// Answers .... handles posting answers to questios
mainRouter.use("/answers", answersRoutes);

// RAG documents (Milestone 3).... upload PDFs, semantic search, grounded Ask AI
mainRouter.use("/rag", ragRoutes);


//














