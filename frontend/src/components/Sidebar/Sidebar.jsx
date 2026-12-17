import { NavLink } from "react-router-dom";
import { BookOpen, LayoutGrid, LogOut, MessageSquare } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import styles from "./Sidebar.module.css";

const links = [
  { to: "/dashboard", label: "Home", icon: LayoutGrid },
  { to: "/my-questions", label: "Your Topics", icon: MessageSquare },
  { to: "/rag-documents", label: "Knowledge Base", icon: BookOpen },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Learner";
  const initials =
    [user?.firstName?.[0], user?.lastName?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "U";

  return (
    <aside className={styles.sidebar}>
      <NavLink className={styles.brand} to="/dashboard" aria-label="Evangadi Forum home">
        <span className={styles.brand__mark} aria-hidden="true"><MessageSquare size={19} /></span>
        <span>Evangadi Forum<small>Learn together. Ask with context.</small></span>
      </NavLink>
      <nav className={styles.navigation} aria-label="Main navigation">
        {links.map(link => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/dashboard"}
              className={({ isActive }) => `${styles.navigation__link} ${isActive ? styles["navigation__link--active"] : ""}`}
            >
              <Icon size={17} aria-hidden="true" />
              <span>{link.label}</span>
            </NavLink>
          );
        })}
      </nav>
      <div className={styles.sidebar__footer}>
        <NavLink className={styles.newQuestion} to="/questions/ask">
          New Question
        </NavLink>
        <div className={styles.profile}>
          <span className={styles.profile__avatar} aria-hidden="true">
            {initials}
          </span>
          <span className={styles.profile__identity}>
            <strong>{displayName}</strong>
            <span>Learner</span>
          </span>
        </div>
        <button
          className={styles.logout}
          type="button"
          onClick={logout}
          aria-label="Log out"
        >
          <LogOut size={16} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}
