import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import {
  ArrowLeft,
  Check,
  Code,
  Link as LinkIcon,
  MessageSquare,
  Pencil,
  Share2,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { questionService } from "../../services/question/question.service";
import { answerService } from "../../services/answer/answer.service";
import styles from "./QuestionDetail.module.css";

const formatDate = value => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
};

const getInitials = name => {
  if (!name) return "U";
  return name
    .split(" ")
    .filter(Boolean)
    .map(part => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

export default function QuestionDetail() {
  const { questionHash } = useParams();
  const { user } = useAuth();
  const [question, setQuestion] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [related, setRelated] = useState([]);
  const [answerText, setAnswerText] = useState("");
  const [fitResult, setFitResult] = useState(null);
  const [loadedQuestionHash, setLoadedQuestionHash] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState("");
  const [relatedError, setRelatedError] = useState("");
  const [copied, setCopied] = useState(false);

  // Inline editing state (question + answers)
  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
  const [questionDraft, setQuestionDraft] = useState({ title: "", content: "" });
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);
  const [editingAnswerId, setEditingAnswerId] = useState(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [isSavingAnswer, setIsSavingAnswer] = useState(false);

  const textareaRef = useRef(null);
  const isLoading = loadedQuestionHash !== questionHash;

  useEffect(() => {
    let mounted = true;
    questionService
      .getSingleQuestion(questionHash)
      .then(response => {
        if (!mounted) return;
        setQuestion(response.question);
        setAnswers(response.answers || []);
        setError("");
      })
      .catch(err => {
        if (!mounted) return;
        setQuestion(null);
        setAnswers([]);
        setError(err.response?.data?.msg || err.response?.data?.message || "Unable to load this question.");
      })
      .finally(() => mounted && setLoadedQuestionHash(questionHash));
    return () => { mounted = false; };
  }, [questionHash]);

  useEffect(() => {
    let mounted = true;
    setRelated([]);
    setRelatedError("");
    questionService
      .getSimilarQuestions(questionHash, 5)
      .then(response => {
        if (!mounted) return;
        const list = Array.isArray(response.data) ? response.data : [];
        // Exclude the current question from the related list if it appears.
        setRelated(list.filter(item => item.questionHash !== questionHash));
      })
      .catch(() => {
        if (mounted) {
          setRelatedError("Related questions are unavailable right now.");
        }
      });
    return () => { mounted = false; };
  }, [questionHash]);

  const checkFit = async () => {
    setError("");
    if (answerText.trim().length < 20) {
      setError("Answer text must be at least 20 characters.");
      return;
    }
    setIsChecking(true);
    try {
      const response = await questionService.assessAnswerFit(questionHash, answerText);
      setFitResult(response.data);
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to assess answer fit.");
    } finally {
      setIsChecking(false);
    }
  };

  const postAnswer = async event => {
    event.preventDefault();
    setError("");
    if (answerText.trim().length < 20) {
      setError("Answer text must be at least 20 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await answerService.postAnswer(question.id, answerText);
      setAnswers(current => [response.data, ...current]);
      setAnswerText("");
      setFitResult(null);
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to post the answer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditQuestion = () => {
    setError("");
    setQuestionDraft({ title: question.title || "", content: question.content || "" });
    setIsEditingQuestion(true);
  };

  const cancelEditQuestion = () => {
    setIsEditingQuestion(false);
    setQuestionDraft({ title: "", content: "" });
    setError("");
  };

  const saveQuestion = async () => {
    setError("");
    if (questionDraft.title.trim().length < 5) {
      setError("Title must be at least 5 characters.");
      return;
    }
    if (questionDraft.content.trim().length < 10) {
      setError("Content must be at least 10 characters.");
      return;
    }
    setIsSavingQuestion(true);
    try {
      const response = await questionService.updateQuestion(questionHash, {
        title: questionDraft.title.trim(),
        content: questionDraft.content.trim(),
      });
      if (response.question) setQuestion(response.question);
      if (Array.isArray(response.answers)) setAnswers(response.answers);
      setIsEditingQuestion(false);
      setQuestionDraft({ title: "", content: "" });
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to update the question.");
    } finally {
      setIsSavingQuestion(false);
    }
  };

  const startEditAnswer = answer => {
    setError("");
    setEditingAnswerId(answer.id);
    setAnswerDraft(answer.content || "");
  };

  const cancelEditAnswer = () => {
    setEditingAnswerId(null);
    setAnswerDraft("");
    setError("");
  };

  const saveAnswer = async answerId => {
    setError("");
    if (answerDraft.trim().length < 20) {
      setError("Answer must be at least 20 characters.");
      return;
    }
    setIsSavingAnswer(true);
    try {
      const response = await answerService.updateAnswer(answerId, answerDraft.trim());
      setAnswers(current =>
        current.map(item =>
          item.id === answerId ? { ...item, ...(response.data || {}), content: answerDraft.trim() } : item,
        ),
      );
      setEditingAnswerId(null);
      setAnswerDraft("");
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to update the answer.");
    } finally {
      setIsSavingAnswer(false);
    }
  };

  const wrapSelection = (prefix, suffix = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = answerText.slice(start, end) || "text";
    const next =
      answerText.slice(0, start) +
      prefix + selected + suffix +
      answerText.slice(end);
    setAnswerText(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + prefix.length + selected.length;
      textarea.setSelectionRange(caret, caret + suffix.length);
    });
  };

  const insertLink = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = answerText.slice(start, end) || "link text";
    const next =
      answerText.slice(0, start) +
      `[${selected}](https://)` +
      answerText.slice(end);
    setAnswerText(next);
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + selected.length + 3; // position inside the url parens
      textarea.setSelectionRange(caret + 7, caret + 7 + 8);
    });
  };

  /**
   * Copy the current page link to the clipboard immediately so sharing is a
   * single click. Falls back to a hidden textarea for older browsers.
   */
  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const helper = document.createElement("textarea");
        helper.value = url;
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked — ignore */
    }
  };

  if (isLoading) return <p className={styles.state}>Loading question...</p>;
  if (error && !question) return <p className={styles.error} role="alert">{error}</p>;
  if (!question) return <p className={styles.state}>Question not found.</p>;

  const isOwner = Number(user?.id) === Number(question.author?.id);
  const authorName = [question.author?.firstName, question.author?.lastName].filter(Boolean).join(" ");
  const wasEdited =
    question.updatedAt && question.createdAt && question.updatedAt !== question.createdAt;

  return (
    <div className={styles.page}>
      <Link to="/dashboard" className={styles.backLink}>
        <ArrowLeft size={16} /> Back to feed
      </Link>

      <div className={styles.topGrid}>
        <article className={styles.question}>
          <div className={styles.questionMeta}>
            <span className={styles.avatar} aria-hidden="true">{getInitials(authorName)}</span>
            <span className={styles.metaText}>
              <strong>{authorName}</strong>
              <small>Posted {formatDate(question.createdAt)}{wasEdited ? " · edited" : ""}</small>
            </span>
            {isOwner && !isEditingQuestion && (
              <button
                type="button"
                className={styles.editIconButton}
                onClick={startEditQuestion}
                aria-label="Edit question"
                title="Edit question"
              >
                <Pencil size={15} />
              </button>
            )}
          </div>

          {isEditingQuestion ? (
            <div className={styles.editForm}>
              {error && <p className={styles.error} role="alert">{error}</p>}
              <label className={styles.editField}>
                <span>Title</span>
                <input
                  type="text"
                  value={questionDraft.title}
                  onChange={event => setQuestionDraft(draft => ({ ...draft, title: event.target.value }))}
                  minLength={5}
                  maxLength={255}
                />
              </label>
              <label className={styles.editField}>
                <span>Details</span>
                <textarea
                  value={questionDraft.content}
                  onChange={event => setQuestionDraft(draft => ({ ...draft, content: event.target.value }))}
                  rows={8}
                  minLength={10}
                />
              </label>
              <div className={styles.editActions}>
                <button type="button" className={styles.cancelButton} onClick={cancelEditQuestion} disabled={isSavingQuestion}>
                  <X size={14} /> Cancel
                </button>
                <button type="button" className={styles.primaryButton} onClick={saveQuestion} disabled={isSavingQuestion}>
                  <Check size={14} /> {isSavingQuestion ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <h2>{question.title}</h2>
              <div className={styles.markdown}><ReactMarkdown>{question.content}</ReactMarkdown></div>
            </>
          )}

          <div className={styles.questionActions}>
            <button type="button" className={styles.ghostButton} onClick={handleShare}>
              {copied ? (
                <><Check size={14} /> Link copied!</>
              ) : (
                <><Share2 size={14} /> Share</>
              )}
            </button>
            <span className={styles.answerCountPill}>
              <MessageSquare size={14} /> {answers.length} {answers.length === 1 ? "Answer" : "Answers"}
            </span>
          </div>
        </article>

        <aside className={styles.related}>
          <h3>Related Questions</h3>
          {relatedError && <p className={styles.relatedEmpty}>{relatedError}</p>}
          {!relatedError && related.length === 0 && (
            <p className={styles.relatedEmpty}>No related questions yet.</p>
          )}
          {related.length > 0 && (
            <ul className={styles.relatedList}>
              {related.map(item => {
                const relAuthor = [item.author?.firstName, item.author?.lastName].filter(Boolean).join(" ");
                return (
                  <li key={item.id || item.questionHash}>
                    <Link to={`/questions/${item.questionHash}`} className={styles.relatedItem}>
                      <strong>{item.title}</strong>
                      <span className={styles.relatedMeta}>
                        <span>{relAuthor || "Anonymous"}</span>
                        <span>{formatDate(item.createdAt)}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>

      <section className={styles.answers}>
        <header className={styles.sectionHeader}>
          <h3>Community Answers ({answers.length})</h3>
        </header>
        {answers.length === 0 && <p className={styles.empty}>No answers yet. Be the first to help.</p>}
        {answers.map(answer => {
          const ansAuthor = [answer.author?.firstName, answer.author?.lastName].filter(Boolean).join(" ");
          const isAnswerOwner = Number(answer.author?.id) === Number(user?.id);
          const isEditingThis = editingAnswerId === answer.id;
          return (
            <article key={answer.id} className={styles.answer}>
              <div className={styles.answerMeta}>
                <span className={styles.avatar} aria-hidden="true">{getInitials(ansAuthor)}</span>
                <span className={styles.metaText}>
                  <strong>{ansAuthor}</strong>
                  <small>{formatDate(answer.createdAt)}</small>
                </span>
                {isAnswerOwner && !isEditingThis && (
                  <button
                    type="button"
                    className={styles.editIconButton}
                    onClick={() => startEditAnswer(answer)}
                    aria-label="Edit answer"
                    title="Edit answer"
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </div>

              {isEditingThis ? (
                <div className={styles.editForm}>
                  {error && <p className={styles.error} role="alert">{error}</p>}
                  <label className={styles.editField}>
                    <span>Answer</span>
                    <textarea
                      value={answerDraft}
                      onChange={event => setAnswerDraft(event.target.value)}
                      rows={6}
                      minLength={20}
                    />
                  </label>
                  <div className={styles.editActions}>
                    <button type="button" className={styles.cancelButton} onClick={cancelEditAnswer} disabled={isSavingAnswer}>
                      <X size={14} /> Cancel
                    </button>
                    <button type="button" className={styles.primaryButton} onClick={() => saveAnswer(answer.id)} disabled={isSavingAnswer}>
                      <Check size={14} /> {isSavingAnswer ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.markdown}><ReactMarkdown>{answer.content}</ReactMarkdown></div>
              )}
            </article>
          );
        })}
      </section>

      {isOwner ? (
        <p className={styles.notice}>You cannot answer your own question.</p>
      ) : (
        <form onSubmit={postAnswer} className={styles.answerForm}>
          <h3>Contribute an answer</h3>
          <p>Share a clear, relevant response. Markdown is supported.</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.editorToolbar}>
            <button type="button" onClick={() => wrapSelection("**")} aria-label="Bold" title="Bold"><strong>B</strong></button>
            <button type="button" onClick={() => wrapSelection("*")} aria-label="Italic" title="Italic"><em>I</em></button>
            <button type="button" onClick={() => wrapSelection("`")} aria-label="Inline code" title="Inline code"><Code size={15} /></button>
            <button type="button" onClick={insertLink} aria-label="Insert link" title="Insert link"><LinkIcon size={15} /></button>
            <span className={styles.charCount}>{answerText.length} characters</span>
          </div>
          <label className={styles.srOnly} htmlFor="answer-content">Write your answer</label>
          <textarea
            id="answer-content"
            ref={textareaRef}
            value={answerText}
            onChange={event => setAnswerText(event.target.value)}
            rows={8}
            minLength={20}
            required
            placeholder="Type your answer here... You can use Markdown to format your code!"
          />
          <div className={styles.actions}>
            <button type="button" className={styles.secondaryButton} onClick={checkFit} disabled={isChecking || isSubmitting}>
              {isChecking ? "Checking..." : "Check answer fit"}
            </button>
            <button type="submit" className={styles.primaryButton} disabled={isSubmitting || isChecking}>
              {isSubmitting ? "Posting..." : "Post answer"}
            </button>
          </div>
          {fitResult && (
            <div className={`${styles.fitResult} ${styles[`fitResult--${fitResult.level}`] || ""}`}>
              <strong>Answer fit: {fitResult.level}</strong>
              <p>{fitResult.note}</p>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
