import { Link } from "react-router-dom";
import { MessageSquareText } from "lucide-react";
import styles from "./QuestionCard.module.css";

/**
 * Formats a timestamp into a short, human-friendly relative age string.
 * @param {string} value - The ISO date string to format.
 * @returns {string} A relative label such as "3 hours ago".
 */
const formatAge = value => {
  if (!value) return "";
  const created = new Date(value);
  const seconds = Math.max(1, Math.floor((Date.now() - created.getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  const weeks = Math.floor(days / 7);
  return `${weeks} week${weeks === 1 ? "" : "s"} ago`;
};

/**
 * Derives up to two uppercase initials from a display name.
 * @param {string} name - The author's full name.
 * @returns {string} The initials, or "U" when no name is available.
 */
const getInitials = name =>
  name
    ? name
        .split(" ")
        .map(part => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "U";

/**
 * A single question row used in the dashboard feed. It links through to the
 * question detail page and summarises author, age, and reply count.
 *
 * @param {Object} props - The component props.
 * @param {Object} props.question - The question record from the API.
 * @param {boolean} [props.isYours=false] - Whether the current user authored it.
 * @returns {JSX.Element} The rendered question link.
 */
export default function QuestionCard({ question, isYours = false }) {
  const authorName = [question.author?.firstName, question.author?.lastName].filter(Boolean).join(" ");
  const answerCount = Number(question.answerCount ?? 0);

  return (
    <Link
      to={`/questions/${question.questionHash}`}
      className={`${styles.question} ${isYours ? styles["question--yours"] : ""}`}
    >
      <span className={styles.avatar}>{getInitials(authorName)}</span>
      <span className={styles.questionBody}>
        <h4>{question.title}</h4>
        <p>{question.content}</p>
        <span className={styles.meta}>
          <span>
            <MessageSquareText size={13} /> {answerCount} {answerCount === 1 ? "reply" : "replies"}
          </span>
          <span>{formatAge(question.createdAt)}{authorName ? ` by ${authorName}` : ""}</span>
        </span>
      </span>
      {isYours && <span className={styles.yoursBadge}>Yours</span>}
    </Link>
  );
}
