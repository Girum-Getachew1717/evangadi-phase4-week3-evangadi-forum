/**
 * ============================================================================
 * FILE: question/service/vector.service.js
 * ============================================================================
 * WHAT THIS FILE DOES :
 *   Semantic search pipeline using Gemini EMBEDDINGS (numbers that represent meaning).
 *
 * FLOW TO EXPLAIN:
 *   1) When a question is posted → embed title+content → save in question_vectors
 *   2) When user searches → embed the query the same way
 *   3) Compare query vector to stored vectors with cosine similarity (0..1)
 *   4) Keep scores >= threshold, sort high→low, take top-k, hydrate question details
 *
 * KEY TERMS:
 *   embedding      = array of floats describing meaning of text
 *   cosineSimilarity = how “aligned” two vectors are (1 = same direction)
 *   threshold      = minimum score to count as “similar” (default 0.75)
 *   k              = max results to return (default 5)
 * ============================================================================
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { safeExecute } from "../../../../db/config.js";

const GEMINI_EMBEDDING_MODEL =
  process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
const rawGeminiKey = process.env.GEMINI_API_KEY;
const GEMINI_API_KEY =
  rawGeminiKey && rawGeminiKey !== "your_gemini_api_key_here"
    ? rawGeminiKey
    : null;
const RECOMMEND_THRESHOLD = Number(process.env.RECOMMEND_THRESHOLD || 0.75);
const RECOMMEND_K = Number(process.env.RECOMMEND_K || 5);

if (!GEMINI_API_KEY) {
  console.warn(
    "GEMINI_API_KEY is missing or placeholder — question embeddings will be skipped until it is set.",
  );
}

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;
const geminiEmbeddingModel = genAI
  ? genAI.getGenerativeModel({ model: GEMINI_EMBEDDING_MODEL })
  : null;

/** Collapse messy whitespace so embeddings are more consistent */
const normalizeWhitespace = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * buildQuestionSourceText(title, content)
 * Text we actually embed (title + blank line + body).
 */
const buildQuestionSourceText = (title, content) =>
  normalizeWhitespace(`${title}\n\n${content}`);

/**
 * cosineSimilarity(a, b)
 * Math formula: (a·b) / (|a| * |b|)
 * Returns 0 if lengths mismatch or a vector is all zeros.
 *
 * DEFENSE ONE-LINER:
 *   “Higher cosine score means the two texts are closer in meaning.”
 */
export const cosineSimilarity = (a, b) => {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

/**
 * generateQuestionEmbedding(sourceText)
 * Calls Gemini embedContent and returns the float array.
 */
export const generateQuestionEmbedding = async (sourceText) => {
  if (!geminiEmbeddingModel) {
    throw new Error("Gemini embedding model is not configured");
  }

  const text = normalizeWhitespace(sourceText);
  const result = await geminiEmbeddingModel.embedContent({
    content: { parts: [{ text }] },
    taskType: "SEMANTIC_SIMILARITY",
  });

  const values = result?.embedding?.values;
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Gemini returned an empty embedding");
  }

  return values;
};

/**
 * storeQuestionVector({ questionId, sourceText, embedding, status })
 * Upserts into question_vectors.
 * status: "ready" | "pending" | "failed"
 * embedding_json stores JSON.stringify(array)
 */
export const storeQuestionVector = async ({
  questionId,
  sourceText,
  embedding,
  status = "ready",
}) => {
  const sql = `
    INSERT INTO question_vectors
      (question_id, source_text, embedding_json, status, model)
    VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      source_text = VALUES(source_text),
      embedding_json = VALUES(embedding_json),
      status = VALUES(status),
      model = VALUES(model)
  `;

  await safeExecute(sql, [
    questionId,
    sourceText,
    JSON.stringify(embedding ?? []),
    status,
    GEMINI_EMBEDDING_MODEL,
  ]);
};

/**
 * embedAndStoreQuestionVector({ questionId, title, content })
 * Best-effort embedding after a question is created.
 * - No API key → status "pending" (question still saved)
 * - API error → status "failed"
 * - Success → status "ready"
 * Never throws to the create-question caller (returns { status }).
 */
export const embedAndStoreQuestionVector = async ({
  questionId,
  title,
  content,
}) => {
  const sourceText = buildQuestionSourceText(title, content);

  try {
    if (!geminiEmbeddingModel) {
      await storeQuestionVector({
        questionId,
        sourceText,
        embedding: [],
        status: "pending",
      });
      return { status: "pending" };
    }

    const embedding = await generateQuestionEmbedding(sourceText);
    await storeQuestionVector({
      questionId,
      sourceText,
      embedding,
      status: "ready",
    });
    return { status: "ready", embedding };
  } catch (error) {
    console.error("Failed to embed question:", error.message);
    await storeQuestionVector({
      questionId,
      sourceText,
      embedding: [],
      status: "failed",
    });
    return { status: "failed", error: error.message };
  }
};

/** Parse embedding_json whether MySQL gave a string or already-parsed array */
const parseEmbedding = (value) => {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

/**
 * retrieveReadyEmbeddings()
 * Loads every question_vectors row with status='ready' for in-memory scoring.
 * (Fine for class project scale; production would use a vector DB.)
 */
const retrieveReadyEmbeddings = async () => {
  try {
    const rows = await safeExecute(
      `SELECT question_id, embedding_json
       FROM question_vectors
       WHERE status = 'ready'`,
    );

    const embeddings = [];
    for (const row of rows) {
      try {
        const embedding = parseEmbedding(row.embedding_json);
        if (embedding.length > 0) {
          embeddings.push({
            questionId: row.question_id,
            embedding,
          });
        }
      } catch (parseError) {
        console.error(
          "Failed to parse embedding for question",
          row.question_id,
          parseError.message,
        );
      }
    }
    return embeddings;
  } catch (error) {
    console.error("MYSQL RETRIEVE EMBEDDINGS ERROR:", error.message);
    throw error;
  }
};

/**
 * fetchQuestionDetailsByIds(scoredHits)
 * After we know top questionIds + scores, JOIN questions/users/answers
 * and re-order results to match the similarity ranking.
 */
const fetchQuestionDetailsByIds = async (scoredHits) => {
  if (!scoredHits.length) {
    return [];
  }

  const questionIds = scoredHits.map((hit) => hit.questionId);
  const placeholders = questionIds.map(() => "?").join(", ");

  const sql = `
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
    WHERE q.question_id IN (${placeholders})
    GROUP BY q.question_id, u.user_id
  `;

  const rows = await safeExecute(sql, questionIds);
  const questionMap = new Map(rows.map((row) => [row.id, row]));

  return scoredHits
    .map((hit) => {
      const row = questionMap.get(hit.questionId);
      if (!row) {
        return null;
      }
      return {
        id: row.id,
        questionHash: row.questionHash,
        title: row.title,
        content: row.content,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        answerCount: Number(row.answerCount),
        score: hit.score,
        author: {
          id: row.userId,
          firstName: row.firstName,
          lastName: row.lastName,
        },
      };
    })
    .filter(Boolean);
};

/**
 * findSimilarQuestionsByText({ sourceText, threshold, k })
 * Main semantic search entry used by GET /api/questions/search.
 */
export const findSimilarQuestionsByText = async ({
  sourceText,
  threshold = RECOMMEND_THRESHOLD,
  k = RECOMMEND_K,
} = {}) => {
  const normalizedK = Math.max(1, Number(k) || RECOMMEND_K);
  const normalizedThreshold =
    threshold === undefined || threshold === null || Number.isNaN(Number(threshold))
      ? RECOMMEND_THRESHOLD
      : Number(threshold);

  const text = normalizeWhitespace(sourceText);
  if (!text) {
    return { similarQuestions: [], queryEmbedding: null };
  }

  if (!geminiEmbeddingModel) {
    throw new Error(
      "Gemini embedding model is not configured. Set a real GEMINI_API_KEY.",
    );
  }

  let queryEmbedding;
  try {
    queryEmbedding = await generateQuestionEmbedding(text);
  } catch (error) {
    console.error("GEMINI API ERROR:", error.message);
    throw new Error(`Failed to embed search query: ${error.message}`);
  }

  const storedEmbeddings = await retrieveReadyEmbeddings();
  const similarities = [];

  for (const stored of storedEmbeddings) {
    try {
      const score = cosineSimilarity(queryEmbedding, stored.embedding);
      if (score >= normalizedThreshold) {
        similarities.push({
          questionId: stored.questionId,
          score,
        });
      }
    } catch (error) {
      console.error(
        "Similarity calculation failed for question",
        stored.questionId,
        error.message,
      );
    }
  }

  similarities.sort((a, b) => b.score - a.score);
  const topResults = similarities.slice(0, normalizedK);

  if (topResults.length === 0) {
    return { similarQuestions: [], queryEmbedding };
  }

  const similarQuestions = await fetchQuestionDetailsByIds(topResults);
  return { similarQuestions, queryEmbedding };
};

/**
 * findSimilarQuestionsByQuestionId(questionId, { k, threshold })
 * “People also asked” style: compare this question’s embedding to others.
 * (Helper available for later UI; search endpoint uses findSimilarQuestionsByText.)
 */
export const findSimilarQuestionsByQuestionId = async (
  questionId,
  { k = RECOMMEND_K, threshold = RECOMMEND_THRESHOLD } = {},
) => {
  const [current] = await safeExecute(
    `SELECT embedding_json FROM question_vectors
     WHERE question_id = ? AND status = 'ready' LIMIT 1`,
    [questionId],
  );

  if (!current?.embedding_json) {
    return [];
  }

  const currentEmbedding = parseEmbedding(current.embedding_json);
  if (!currentEmbedding.length) {
    return [];
  }

  const rows = await safeExecute(
    `SELECT q.question_id, q.question_hash, q.title, q.content, q.created_at,
            qv.embedding_json
     FROM question_vectors qv
     INNER JOIN questions q ON q.question_id = qv.question_id
     WHERE qv.status = 'ready' AND qv.question_id <> ?`,
    [questionId],
  );

  return rows
    .map((row) => {
      const embedding = parseEmbedding(row.embedding_json);
      const score = cosineSimilarity(currentEmbedding, embedding);
      return {
        question_id: row.question_id,
        question_hash: row.question_hash,
        title: row.title,
        content: row.content,
        created_at: row.created_at,
        score,
      };
    })
    .filter((item) => item.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
};

export { buildQuestionSourceText, RECOMMEND_THRESHOLD, RECOMMEND_K };
