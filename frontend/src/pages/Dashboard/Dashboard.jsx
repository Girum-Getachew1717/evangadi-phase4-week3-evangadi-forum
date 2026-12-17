import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { BookOpen, BrainCircuit, LibraryBig, PenSquare } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { questionService } from "../../services/question/question.service";
import QuestionCard from "../../components/QuestionCard/QuestionCard";
import styles from "./Dashboard.module.css";

export default function Dashboard() {
  const { user } = useAuth();
  const { searchQuery = "" } = useOutletContext() || {};
  const [questions, setQuestions] = useState([]);
  const [allQuestions, setAllQuestions] = useState([]);
  const [mine, setMine] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchMode, setSearchMode] = useState("keyword"); // "keyword" | "semantic"
  const [isSemanticLoading, setIsSemanticLoading] = useState(false);
  const [semanticError, setSemanticError] = useState("");

  const firstName = user?.firstName?.trim();
  const welcomeLine = firstName
    ? `Good to see you, ${firstName}.`
    : "Good to see you.";

  const loadSearch = useCallback(async search => {
    setIsLoading(true);
    setError("");
    setSearchMode("keyword");
    setSemanticError("");
    try {
      const response = await questionService.getQuestions({ search: search.trim() });
      setQuestions(response.data || []);
    } catch (err) {
      setError(err.response?.data?.msg || err.response?.data?.message || "Unable to load questions.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const runSemanticSearch = useCallback(async query => {
    setIsSemanticLoading(true);
    setSemanticError("");
    setSearchMode("semantic");
    try {
      const response = await questionService.searchQuestionsSemantic(query.trim(), 10);
      setQuestions(response.data || []);
    } catch (err) {
      setSemanticError(
        err.response?.data?.msg ||
          err.response?.data?.message ||
          "Semantic search failed. Try again or refine your keywords.",
      );
    } finally {
      setIsSemanticLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      questionService.getQuestions(),
      questionService.getQuestions({ mine: true }),
    ])
      .then(([allResponse, mineResponse]) => {
        if (!mounted) return;
        const all = allResponse.data || [];
        setAllQuestions(all);
        setQuestions(all);
        setMine(mineResponse.data || []);
      })
      .catch(err => {
        if (mounted) {
          setError(err.response?.data?.msg || err.response?.data?.message || "Unable to load questions.");
        }
      })
      .finally(() => mounted && setIsLoading(false));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      // Reset to the full feed whenever the search bar is cleared.
      setQuestions(allQuestions);
      setSearchMode("keyword");
      setSemanticError("");
      setError("");
      return;
    }
    const timeout = window.setTimeout(() => {
      loadSearch(searchQuery);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchQuery, loadSearch, allQuestions]);

  const stats = useMemo(() => ({
    questions: allQuestions.length,
    replies: allQuestions.reduce((total, question) => total + Number(question.answerCount || 0), 0),
    unanswered: allQuestions.filter(question => Number(question.answerCount || 0) === 0).length,
    yours: mine.length,
  }), [allQuestions, mine]);

  const hasSearched = searchQuery.trim().length > 0;
  const showSemanticButton =
    hasSearched &&
    searchMode === "keyword" &&
    !isLoading &&
    !error &&
    questions.length === 0;
  const isSemanticActive = searchMode === "semantic";

  return (
    <div className={styles.page}>
      {!hasSearched && (
        <section className={styles.welcomeCard}>
          <p className={styles.eyebrow}>Forum home</p>
          <h2>{welcomeLine}</h2>
          <p className={styles.subtitle}>
            Start a topic, revisit your own threads, or skim the live feed. Search above works from any page once you are back on Home.
          </p>

          <div className={styles.quickActions}>
            <Link className={styles.quickAction} to="/questions/ask">
              <span className={styles.quickAction__icon}><PenSquare size={20} /></span>
              <span><strong>New question</strong><small>Share context, errors, and what you already tried</small></span>
            </Link>
            <Link className={styles.quickAction} to="/my-questions">
              <span className={styles.quickAction__icon}><LibraryBig size={20} /></span>
              <span><strong>Your topics</strong><small>Filtered list of threads you authored</small></span>
            </Link>
            <Link className={styles.quickAction} to="/rag-documents">
              <span className={styles.quickAction__icon}><BookOpen size={20} /></span>
              <span><strong>Knowledge base</strong><small>Course library, uploads, and retrieval-backed context</small></span>
            </Link>
          </div>

          <p className={styles.feedNote}>
            Figures below describe the newest threads in this feed (up to 100 from the API).
          </p>
          <div className={styles.stats}>
            <article><span>Questions</span><strong>{stats.questions}</strong></article>
            <article><span>Replies</span><strong>{stats.replies}</strong></article>
            <article><span>Unanswered</span><strong>{stats.unanswered}</strong></article>
            <article><span>Yours</span><strong>{stats.yours}</strong></article>
          </div>
        </section>
      )}

      <section className={styles.feedCard}>
        <header className={styles.feedHeader}>
          <div>
            <h3>Discussion feed</h3>
            <p>
              {hasSearched
                ? `${isSemanticActive ? "AI semantic results" : "Results"} for "${searchQuery.trim()}"`
                : "Your threads use a slim left accent in this list."}
            </p>
          </div>
          {isSemanticActive && (
            <span className={styles.semanticBadge}><BrainCircuit size={12} /> AI search</span>
          )}
          {!isSemanticActive && (
            <button type="button" className={styles.sortButton}>Newest threads</button>
          )}
        </header>

        {isLoading && <p className={styles.state}>Loading questions...</p>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {semanticError && <p className={styles.error} role="alert">{semanticError}</p>}
        {!isLoading && !error && !semanticError && questions.length === 0 && (
          <div className={styles.empty}>
            <h3>No questions found</h3>
            <p>Try a different search or ask the community a question.</p>
            {showSemanticButton && (
              <button
                type="button"
                className={styles.semanticButton}
                onClick={() => runSemanticSearch(searchQuery)}
                disabled={isSemanticLoading}
              >
                <BrainCircuit size={16} />
                {isSemanticLoading ? "Searching..." : "Try AI semantic search"}
              </button>
            )}
            {!showSemanticButton && <Link to="/questions/ask">Ask a question</Link>}
          </div>
        )}
        {!isLoading && questions.length > 0 && (
          <div className={styles.questionList}>
            {questions.map(question => (
              <QuestionCard
                key={question.id || question.questionHash}
                question={question}
                isYours={Number(question.author?.id) === Number(user?.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
