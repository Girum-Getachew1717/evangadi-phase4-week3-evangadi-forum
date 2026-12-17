/**
 * ============================================================================
 * FILE: question/service/geminiTextCoach.service.js
 * ============================================================================
 * WHAT THIS FILE DOES:
 *   Talks to Google Gemini TEXT model (not embeddings) for coaching features:
 *   1) draft-coach  → tips to improve a question before posting
 *   2) answer-fit   → strong | partial | weak relevance of an answer draft
 *
 * DEFENSE TIP:
 *   “We ask Gemini for JSON only, parse it safely, and validate the shape.
 *    If the API key is missing, we return 503 Service Unavailable.”
 * ============================================================================
 */

import { GoogleGenerativeAI } from "@google/generative-ai";
import { ServiceUnavailableError } from "../../../errors/index.js";

const rawGeminiKey = process.env.GEMINI_API_KEY;
// Treat placeholder from .env.example as “not configured”
const GEMINI_API_KEY =
  rawGeminiKey && rawGeminiKey !== "your_gemini_api_key_here"
    ? rawGeminiKey
    : null;
const GEMINI_TEXT_MODEL =
  process.env.GEMINI_TEXT_MODEL || "gemini-2.0-flash-lite";

/** Allowed answer-fit levels from the academy prompt */
const ALLOWED_LEVELS = new Set(["strong", "partial", "weak"]);

const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;
const textModel = genAI
  ? genAI.getGenerativeModel({ model: GEMINI_TEXT_MODEL })
  : null;

/**
 * parseJsonObjectFromGeminiText(raw)
 * Gemini sometimes wraps JSON in ```json ... ``` fences.
 * This strips fences (if any) then JSON.parse.
 */
const parseJsonObjectFromGeminiText = (raw) => {
  const text = String(raw || "").trim();
  if (!text) {
    throw new Error("Empty Gemini response");
  }

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : text).trim();
  return JSON.parse(candidate);
};

/**
 * fetchGeminiJsonTextResponse(userPrompt)
 * Low-level call: generateContent → response text.
 * Throws ServiceUnavailableError if model was never configured.
 */
const fetchGeminiJsonTextResponse = async (userPrompt) => {
  if (!textModel) {
    throw new ServiceUnavailableError(
      "Gemini text model is not configured. Set a real GEMINI_API_KEY.",
    );
  }

  const result = await textModel.generateContent(userPrompt);
  const text = result?.response?.text?.() ?? "";
  return String(text).trim();
};

/**
 * generateQuestionDraftCoachService({ title, content })
 * Returns { tips: string[] } (3–5 short coaching tips).
 * If Gemini returns junk, we fall back to two generic helpful tips.
 */
export const generateQuestionDraftCoachService = async ({ title, content }) => {
  const userPrompt = `
You help learners write clearer technical forum posts.

Question TITLE:
${String(title || "").trim()}

Question BODY (markdown allowed):
${String(content || "").trim()}

Reply with ONLY valid JSON (no markdown fences), exactly this shape:
{"tips":["...","..."]}

Rules:
- tips: array of 3 to 5 short strings (each under 120 characters).
- Focus on: missing context (error message, expected vs actual), reproducibility, a sharper title idea if needed, tone for peers.
- Do not claim the question is "correct" or grade homework; give constructive checklist-style tips only.
`.trim();

  try {
    const raw = await fetchGeminiJsonTextResponse(userPrompt);
    const parsed = parseJsonObjectFromGeminiText(raw);
    let tips = Array.isArray(parsed?.tips)
      ? parsed.tips
          .filter((t) => typeof t === "string" && t.trim())
          .map((t) => t.trim())
      : [];

    tips = tips.slice(0, 5);

    if (tips.length === 0) {
      tips = [
        "Add any error messages or exact behavior you see.",
        "Say what you already tried and what you expected instead.",
      ];
    }

    return { tips };
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      throw error;
    }
    console.error("Question draft coach failed:", error.message);
    throw new ServiceUnavailableError(
      `Failed to generate draft suggestions: ${error.message}`,
    );
  }
};

/**
 * assessAnswerAgainstQuestionService({ questionTitle, questionContent, answerText })
 * Relevance-only judge (not correctness grading).
 * Returns { level: "strong"|"partial"|"weak", note: string }.
 */
export const assessAnswerAgainstQuestionService = async ({
  questionTitle,
  questionContent,
  answerText,
}) => {
  const userPrompt = `
You review whether a forum answer draft addresses a question.
Judge relevance and completeness only — not correctness or style.

QUESTION TITLE:
${String(questionTitle || "").trim()}

QUESTION BODY:
${String(questionContent || "").trim()}

ANSWER DRAFT:
${String(answerText || "").trim()}

Reply with JSON only (no markdown), exactly:
{"level":"strong"|"partial"|"weak","note":"one short sentence"}
`.trim();

  try {
    const raw = await fetchGeminiJsonTextResponse(userPrompt);
    const parsed = parseJsonObjectFromGeminiText(raw);
    const level = String(parsed?.level || "")
      .trim()
      .toLowerCase();
    const note = String(parsed?.note || "").trim();

    // Reject unexpected shapes so the frontend always gets a known contract
    if (!ALLOWED_LEVELS.has(level) || !note) {
      throw new Error("Gemini returned an invalid fit payload");
    }

    return { level, note };
  } catch (error) {
    if (error instanceof ServiceUnavailableError) {
      throw error;
    }
    console.error("Answer fit assessment failed:", error.message);
    throw new ServiceUnavailableError(
      `Failed to assess answer fit: ${error.message}`,
    );
  }
};
