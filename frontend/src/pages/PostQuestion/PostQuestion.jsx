import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Code, Link as LinkIcon, Sparkles } from "lucide-react";
import { questionService } from "../../services/question/question.service";
import styles from "./PostQuestion.module.css";

export default function PostQuestion() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ title: "", content: "" });
  const [coachFeedback, setCoachFeedback] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCoaching, setIsCoaching] = useState(false);
  const [error, setError] = useState("");
  const contentRef = useRef(null);

  const updateField = event => {
    setFormData(current => ({ ...current, [event.target.name]: event.target.value }));
  };

  const wrapSelection = (prefix, suffix = prefix) => {
    const textarea = contentRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = formData.content.slice(start, end) || "text";
    const next =
      formData.content.slice(0, start) +
      prefix + selected + suffix +
      formData.content.slice(end);
    setFormData(current => ({ ...current, content: next }));
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + prefix.length + selected.length;
      textarea.setSelectionRange(caret, caret + suffix.length);
    });
  };

  const insertLink = () => {
    const textarea = contentRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = formData.content.slice(start, end) || "link text";
    const next =
      formData.content.slice(0, start) +
      `[${selected}](https://)` +
      formData.content.slice(end);
    setFormData(current => ({ ...current, content: next }));
    requestAnimationFrame(() => {
      textarea.focus();
      const caret = start + selected.length + 3;
      textarea.setSelectionRange(caret + 7, caret + 7 + 8);
    });
  };

  const getCoachFeedback = async () => {
    setError("");
    if (formData.title.trim().length < 5 || formData.content.trim().length < 10) {
      setError("Title must be at least 5 characters and content at least 10 characters.");
      return;
    }
    setIsCoaching(true);
    try {
      const response = await questionService.generateQuestionDraftCoach(formData);
      setCoachFeedback(response.data);
    } catch (err) {
      const message =
        err.response?.data?.msg ||
        err.response?.data?.message ||
        (err.code === "ECONNABORTED" || err.code === "ETIMEDOUT"
          ? "AI feedback took too long to respond. Please try again."
          : "Unable to generate draft feedback.");
      setError(message);
    } finally {
      setIsCoaching(false);
    }
  };

  const submitQuestion = async event => {
    event.preventDefault();
    setError("");
    if (formData.title.trim().length < 5 || formData.content.trim().length < 10) {
      setError("Title must be at least 5 characters and content at least 10 characters.");
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await questionService.createQuestion(formData);
      navigate(`/questions/${response.data.questionHash}`);
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to post the question.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={submitQuestion} className={styles.form}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Ask the cohort</p>
        <h2>Publish to the forum</h2>
        <p>Public threads help the whole cohort. Write as if a classmate will debug your issue tomorrow. They only know what you put on the page.</p>
      </header>

      <section className={styles.guidance}>
        <h3>Write questions people can answer in one pass</h3>
        <p className={styles.guidance__lead}>
          Mentors volunteer their time. Give them runnable context, expected vs actual behavior, and a tight scope so they can reproduce the issue without guessing your setup.
        </p>
        <div className={styles.guidance__group}>
          <h4>Checklist before you post</h4>
          <ul>
            <li>Title as a headline that states the symptom and tech stack (e.g., "React 19: state resets after navigation").</li>
            <li>Repro steps numbered, with environment (OS, browser, Node version) when it matters.</li>
            <li>Minimal code in fenced markdown blocks; trim unrelated lines so readers scan faster.</li>
            <li>Exact errors copied verbatim, including stack trace snippets when debugging backend routes.</li>
          </ul>
        </div>
        <div className={styles.guidance__group}>
          <h4>Validation rules (enforced by the form)</h4>
          <ul>
            <li>Title length: Must be between 5 and 255 characters.</li>
            <li>Body length: Must contain a minimum of 10 characters detailing your problem.</li>
            <li>Single topic: Split unrelated bugs into separate threads so search and embeddings stay precise.</li>
          </ul>
        </div>
      </section>

      {error && <p className={styles.error} role="alert">{error}</p>}

      <label className={styles.field}>
        <span>Title</span>
        <small>Be specific and imagine you're asking a question to another person.</small>
        <input
          name="title"
          value={formData.title}
          onChange={updateField}
          minLength={5}
          maxLength={255}
          required
          placeholder="e.g. How do I handle state management using Context API in React?"
        />
      </label>

      <label className={styles.field}>
        <span>What are the details of your problem?</span>
        <small>Introduce the problem and expand on what you put in the title. Minimum 10 characters.</small>
        <div className={styles.editorToolbar}>
          <button type="button" onClick={() => wrapSelection("**")} aria-label="Bold" title="Bold"><strong>B</strong></button>
          <button type="button" onClick={() => wrapSelection("*")} aria-label="Italic" title="Italic"><em>I</em></button>
          <button type="button" onClick={() => wrapSelection("`")} aria-label="Inline code" title="Inline code"><Code size={15} /></button>
          <button type="button" onClick={insertLink} aria-label="Insert link" title="Insert link"><LinkIcon size={15} /></button>
          <span className={styles.charCount}>{formData.content.length} characters</span>
        </div>
        <textarea
          name="content"
          ref={contentRef}
          value={formData.content}
          onChange={updateField}
          rows={11}
          minLength={10}
          required
          placeholder="Include all the information someone would need to answer your question... You can use Markdown to format your code!"
        />
      </label>

      <div className={styles.actionsRow}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={getCoachFeedback}
          disabled={isCoaching || isSubmitting}
        >
          <Sparkles size={15} />
          {isCoaching ? "Checking draft..." : "AI suggestions"}
        </button>
        <span className={styles.actionsNote}>Suggestions only. You still choose what to post.</span>
      </div>

      {coachFeedback?.tips && (
        <section className={styles.coach}>
          <div className={styles.coach__heading}>
            <span aria-hidden="true">✦</span>
            <div><h3>AI Draft Coach</h3><p>Suggestions to make your question clearer</p></div>
          </div>
          <ul>{coachFeedback.tips.map((tip, index) => <li key={`${tip}-${index}`}>{tip}</li>)}</ul>
        </section>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cancelButton}
          onClick={() => navigate("/dashboard")}
          disabled={isSubmitting || isCoaching}
        >
          Cancel
        </button>
        <button type="submit" className={styles.primaryButton} disabled={isSubmitting || isCoaching}>
          {isSubmitting ? "Posting..." : "Post Question"}
        </button>
      </div>
    </form>
  );
}
