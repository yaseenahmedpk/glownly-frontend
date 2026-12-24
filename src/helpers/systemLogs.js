// Shared by the System Logs page and its entry drawer.

/** The pill colour of a log level. */
export const levelTone = (level) => {
  if (["emergency", "alert", "critical", "error"].includes(level)) return "is-danger";
  if (level === "warning") return "is-warning";
  if (level === "notice" || level === "info") return "is-success";
  return "is-dark";
};

/** `Illuminate\Database\QueryException` → `QueryException`. */
export const shortClass = (name) => (name ? name.split("\\").pop() : "");

/** A long path keeps its end, which names the file. */
export const shortPath = (path, keep = 3) => {
  if (!path) return "";
  const parts = path.split(/[\\/]/);
  return parts.length > keep ? `…/${parts.slice(-keep).join("/")}` : path;
};

/** `2026-12-23` as a date of the reader's language, without moving it to another day. */
export const formatLogDate = (date, locale) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
