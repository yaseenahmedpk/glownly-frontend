const actionTones = {
  created: "success",
  updated: "info",
  deleted: "danger",
  logged_in: "teal",
  logged_out: "neutral",
  failed: "warning",
  error: "danger",
};

export const actionTone = (action) => actionTones[action] || "neutral";

export const humanize = (value) =>
  String(value || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (first) => first.toUpperCase());

const translated = (t, te, key, value) => (te(key) ? t(key) : humanize(value));

export const actionLabel = (t, te, action) =>
  translated(t, te, `activity_action_${action}`, action);

export const subjectTypeLabel = (t, te, type) =>
  translated(t, te, `activity_subject_${type}`, type);

export const recordName = (log) =>
  log.subject?.label || (log.subject?.id ? `#${log.subject.id}` : "");

export const logSummary = (log) =>
  log.description || (log.properties?.reason ? humanize(log.properties.reason) : "");

// The mobile apps send no X-Client-Type header, so the API stores them as "web".
export const sourceLabel = (t, log) => {
  if (/dart|okhttp|cfnetwork/i.test(log.user_agent || "")) {
    return t("activity_source_mobile");
  }

  return !log.client_type || log.client_type === "web"
    ? t("activity_source_web")
    : humanize(log.client_type);
};

export const initials = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

export const formatDate = (value, locale) =>
  value ? new Date(value).toLocaleDateString(locale, { dateStyle: "medium" }) : "-";

export const formatTime = (value, locale) =>
  value ? new Date(value).toLocaleTimeString(locale, { timeStyle: "short" }) : "";

export const formatDateTime = (value, locale) =>
  value
    ? new Date(value).toLocaleString(locale, { dateStyle: "medium", timeStyle: "medium" })
    : "-";
