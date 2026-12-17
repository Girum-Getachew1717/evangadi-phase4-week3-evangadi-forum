import styles from "./Navbar.module.css";
import { LogOut, Search } from "lucide-react";

export default function Navbar({
  title,
  subtitle,
  user,
  onLogout,
  searchQuery = "",
  onSearchChange,
  showSearch = false,
}) {
  const displayName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "User";
  const initials =
    [user?.firstName?.[0], user?.lastName?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "U";

  return (
    <header className={styles.navbar}>
      <div className={styles.navbar__heading}>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {showSearch && (
        <form className={styles.navbar__search} onSubmit={event => event.preventDefault()}>
          <Search size={16} aria-hidden="true" />
          <label className={styles.srOnly} htmlFor="question-search">Search questions</label>
          <input
            id="question-search"
            value={searchQuery}
            onChange={event => onSearchChange(event.target.value)}
            placeholder="Search questions by keyword..."
            autoComplete="off"
          />
        </form>
      )}
      <div className={styles.navbar__user}>
        <span className={styles.navbar__name}>{displayName}</span>
        <span className={styles.avatar} aria-hidden="true">
          {initials}
        </span>
        <button
          className={styles.logout}
          type="button"
          onClick={onLogout}
          aria-label="Log out"
        >
          <LogOut size={17} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
