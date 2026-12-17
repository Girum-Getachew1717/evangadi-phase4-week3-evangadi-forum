import express from "express";
import { authenticateUser } from "../../../middleware/authentication.js";
import {
  createDocumentController,
  getDocumentFileController,
  getDocumentMetaController,
  listDocumentsController,
  queryDocumentController,
  searchInDocumentController,
} from "../controller/rag.controller.js";
import { createDocumentMulterErrorHandler } from "../upload/rag.upload.config.js";
import {
  documentIdParamValidation,
  queryDocumentValidation,
  searchDocumentValidation,
} from "../validations/rag.validation.js";

const router = express.Router();

router.use(authenticateUser);

router.get("/documents", listDocumentsController);

router.post(
  "/documents",
  createDocumentMulterErrorHandler,
  createDocumentController,
);

router.get(
  "/documents/:documentId",
  documentIdParamValidation,
  getDocumentMetaController,
);

router.get(
  "/documents/:documentId/file",
  documentIdParamValidation,
  getDocumentFileController,
);

router.get(
  "/documents/:documentId/search",
  searchDocumentValidation,
  searchInDocumentController,
);

router.post(
  "/documents/:documentId/query",
  queryDocumentValidation,
  queryDocumentController,
);

export default router;
