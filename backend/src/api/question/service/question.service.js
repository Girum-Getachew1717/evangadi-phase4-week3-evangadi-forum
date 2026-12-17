import crypto from "crypto";
import { safeExecute } from "../../../../db/config.js";
import {
  BadRequestError,
  NotFoundError,
  UnauthenticatedError,
} from "../../../errors/index.js";
import {
  buildQuestionSourceText,
  embedAndStoreQuestionVector,
  findSimilarQuestionsByQuestionId,
  findSimilarQuestionsByText,
  generateQuestionEmbedding,
  RECOMMEND_K,
  RECOMMEND_THRESHOLD,
  storeQuestionVector,
} from "./vector.service.js";

const generateQuestionHash = () => crypto.randomBytes(8).toString("hex");
const MAX_ANSWERS_PER_QUESTION = 100;

export const createQuestionWithVectorService = async (payload) => {
  const { userId, title, content } = payload;
  const trimmedTitle = String(title).trim();
  const trimmedContent = String(content).trim();
  const questionHash = generateQuestionHash();

  const insertSql = `
    INSERT INTO questions (question_hash, user_id, title, content)
    VALUES (?, ?, ?, ?)
  `;

  let questionResult;
  try {
    questionResult = await safeExecute(insertSql, [
      questionHash,
      userId,
      trimmedTitle,
      trimmedContent,
    ]);
  } catch (error) {
    if (error?.code === "ER_NO_REFERENCED_ROW_2") {
      throw new BadRequestError("User does not exist.");
    }
    throw error;
  }

  const questionId = questionResult.insertId;
  const creationResult = {
    id: questionId,
    questionHash,
    title: trimmedTitle,
    content: trimmedContent,
    userId,
  };

  await embedAndStoreQuestionVector({
    questionId,
    title: trimmedTitle,
    content: trimmedContent,
  });

  return { question: creationResult };
};

const buildQuestionFilters = (filters) => {
  const conditions = [];
  const params = [];

  if (filters.search) {
    conditions.push("(q.title LIKE ? OR q.content LIKE ?)");
    const searchTerm = `%${filters.search}%`;
    params.push(searchTerm, searchTerm);
  }

  if (filters.mine && filters.userId) {
    conditions.push("q.user_id = ?");
    params.push(filters.userId);
  }

  if (conditions.length === 0) {
    return { whereClause: "", params };
  }

  return {
    whereClause: `WHERE ${conditions.join(" AND ")}`,
    params,
  };
};

export const getQuestionsService = async (filters) => {
  const normalizedLimit = 100;
  const sortColumn = "q.created_at";
  const normalizedSortOrder = "DESC";
  const { whereClause, params } = buildQuestionFilters(filters);

  const listSql = `
    SELECT
      q.question_id AS id,
      q.question_hash AS questionHash,
      q.title,
      q.content,
      q.created_at AS createdAt,
      q.updated_at AS updatedAt,
      u.user_id AS userId,
      u.first_name AS firstName,
      u.last_name AS lastName,
      COUNT(DISTINCT a.answer_id) AS answerCount
    FROM questions q
    JOIN users u ON u.user_id = q.user_id
    LEFT JOIN answers a ON a.question_id = q.question_id
    ${whereClause}
    GROUP BY q.question_id, u.user_id
    ORDER BY ${sortColumn} ${normalizedSortOrder}
    LIMIT ${normalizedLimit}
  `;

  const rows = await safeExecute(listSql, params);

  return {
    data: rows.map((question) => ({
      id: question.id,
      questionHash: question.questionHash,
      title: question.title,
      content: question.content,
      answerCount: Number(question.answerCount),
      createdAt: question.createdAt,
      updatedAt: question.updatedAt,
      author: {
        id: question.userId,
        firstName: question.firstName,
        lastName: question.lastName,
      },
    })),
    meta: {
      limit: normalizedLimit,
      total: rows.length,
      sortBy: "newest",
      sortOrder: normalizedSortOrder,
    },
  };
};

export const getSingleQuestionService = async ({
  questionHash,
  includeAnswers = true,
}) => {
  const questionSql = `
    SELECT
      q.question_id AS id,
      q.question_hash AS questionHash,
      q.title,
      q.content,
      q.created_at AS createdAt,
      q.updated_at AS updatedAt,
      u.user_id AS userId,
      u.first_name AS firstName,
      u.last_name AS lastName,
      COUNT(DISTINCT a.answer_id) AS answerCount
    FROM questions q
    JOIN users u ON u.user_id = q.user_id
    LEFT JOIN answers a ON a.question_id = q.question_id
    WHERE q.question_hash = ?
    GROUP BY q.question_id, u.user_id
  `;

  const questionRows = await safeExecute(questionSql, [questionHash]);
  if (!questionRows.length) {
    throw new NotFoundError("Question not found");
  }

  const question = questionRows[0];
  const mappedQuestion = {
    id: question.id,
    questionHash: question.questionHash,
    title: question.title,
    content: question.content,
    answerCount: Number(question.answerCount),
    createdAt: question.createdAt,
    updatedAt: question.updatedAt,
    author: {
      id: question.userId,
      firstName: question.firstName,
      lastName: question.lastName,
    },
  };

  if (!includeAnswers) {
    return { question: mappedQuestion };
  }

  const answersSql = `
    SELECT
      a.answer_id AS id,
      a.content,
      a.created_at AS createdAt,
      a.updated_at AS updatedAt,
      au.user_id AS userId,
      au.first_name AS firstName,
      au.last_name AS lastName
    FROM answers a
    JOIN users au ON au.user_id = a.user_id
    WHERE a.question_id = ?
    ORDER BY a.created_at DESC
    LIMIT ${MAX_ANSWERS_PER_QUESTION}
  `;

  const answerRows = await safeExecute(answersSql, [question.id]);

  return {
    question: mappedQuestion,
    answers: answerRows.map((answer) => ({
      id: answer.id,
      content: answer.content,
      createdAt: answer.createdAt,
      updatedAt: answer.updatedAt,
      author: {
        id: answer.userId,
        firstName: answer.firstName,
        lastName: answer.lastName,
      },
    })),
    answersMeta: {
      limit: MAX_ANSWERS_PER_QUESTION,
      total: answerRows.length,
    },
  };
};

export const updateQuestionService = async ({
  questionHash,
  userId,
  title,
  content,
}) => {
  const questionRows = await safeExecute(
    "SELECT question_id AS id, user_id AS userId, title FROM questions WHERE question_hash = ? LIMIT 1",
    [questionHash],
  );
  if (!questionRows.length) {
    throw new NotFoundError("Question not found");
  }

  const existing = questionRows[0];
  if (Number(existing.userId) !== Number(userId)) {
    throw new UnauthenticatedError(
      "You are not authorized to update this question",
    );
  }

  const trimmedTitle = String(title).trim();
  const trimmedContent = String(content).trim();

  await safeExecute(
    "UPDATE questions SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE question_id = ?",
    [trimmedTitle, trimmedContent, existing.id],
  );

  if (existing.title !== trimmedTitle) {
    const sourceText = buildQuestionSourceText(trimmedTitle, "");
    try {
      const embedding = await generateQuestionEmbedding(sourceText);
      await storeQuestionVector({
        questionId: existing.id,
        sourceText,
        embedding,
        status: "ready",
      });
    } catch (error) {
      console.error("Failed to update vector for question:", error.message);
      await storeQuestionVector({
        questionId: existing.id,
        sourceText,
        embedding: [],
        status: "failed",
      }).catch((e) => console.error("Failed to save failed status", e));
    }
  }

  return getSingleQuestionService({ questionHash });
};

export const searchQuestionsSemanticService = async ({
  query,
  k = RECOMMEND_K,
  threshold,
}) => {
  const sourceText = buildQuestionSourceText(query, "");
  const searchThreshold =
    threshold !== undefined && threshold !== null && threshold !== ""
      ? Number(threshold)
      : RECOMMEND_THRESHOLD;
  const searchK = Number(k) || RECOMMEND_K;

  const result = await findSimilarQuestionsByText({
    sourceText,
    threshold: searchThreshold,
    k: searchK,
  });

  return {
    data: result.similarQuestions,
    meta: {
      query,
      k: searchK,
      threshold: searchThreshold,
      total: result.similarQuestions.length,
    },
  };
};

export const getSimilarQuestionsService = async ({
  questionHash,
  k = RECOMMEND_K,
  threshold,
}) => {
  const questionRows = await safeExecute(
    "SELECT question_id AS id FROM questions WHERE question_hash = ? LIMIT 1",
    [questionHash],
  );
  if (!questionRows.length) {
    throw new NotFoundError("Question not found");
  }

  const questionId = questionRows[0].id;
  const searchThreshold =
    threshold !== undefined && threshold !== null && threshold !== ""
      ? Number(threshold)
      : RECOMMEND_THRESHOLD;
  const searchK = Number(k) || RECOMMEND_K;

  const similarRaw = await findSimilarQuestionsByQuestionId(questionId, {
    k: searchK,
    threshold: searchThreshold,
  });

  const similarQuestions = similarRaw.map((item) => ({
    id: item.question_id ?? item.id,
    questionHash: item.question_hash ?? item.questionHash,
    title: item.title,
    content: item.content,
    createdAt: item.created_at ?? item.createdAt,
    score: item.score,
    answerCount: Number(item.answerCount ?? 0),
    author: item.author || {
      id: item.userId,
      firstName: item.firstName,
      lastName: item.lastName,
    },
  }));

  // Enrich with author + answerCount when the vector helper returns flat rows.
  if (similarQuestions.length && !similarQuestions[0].author?.firstName) {
    const ids = similarQuestions.map((q) => q.id).filter(Boolean);
    if (ids.length) {
      const placeholders = ids.map(() => "?").join(",");
      const details = await safeExecute(
        `SELECT
           q.question_id AS id,
           q.question_hash AS questionHash,
           q.title,
           q.content,
           q.created_at AS createdAt,
           u.user_id AS userId,
           u.first_name AS firstName,
           u.last_name AS lastName,
           COUNT(DISTINCT a.answer_id) AS answerCount
         FROM questions q
         JOIN users u ON u.user_id = q.user_id
         LEFT JOIN answers a ON a.question_id = q.question_id
         WHERE q.question_id IN (${placeholders})
         GROUP BY q.question_id, u.user_id`,
        ids,
      );
      const map = Object.fromEntries(details.map((row) => [String(row.id), row]));
      for (const item of similarQuestions) {
        const row = map[String(item.id)];
        if (!row) continue;
        item.questionHash = row.questionHash;
        item.title = row.title;
        item.content = row.content;
        item.createdAt = row.createdAt;
        item.answerCount = Number(row.answerCount);
        item.author = {
          id: row.userId,
          firstName: row.firstName,
          lastName: row.lastName,
        };
      }
    }
  }

  return {
    data: similarQuestions,
    meta: {
      questionHash,
      k: searchK,
      threshold: searchThreshold,
      total: similarQuestions.length,
    },
  };
};
