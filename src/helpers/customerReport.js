const TONES = {
  active: "is-success",
  completed: "is-success",
  delivered: "is-success",
  read: "is-success",
  in_progress: "is-warning",
  queued: "is-warning",
  sending: "is-warning",
  pending: "is-warning",
  cancelled: "is-danger",
  deleted: "is-danger",
  failed: "is-danger",
};

export const VISIT_STATUSES = ["in_progress", "completed", "cancelled"];

export const WHATSAPP_STATUSES = ["queued", "sent", "delivered", "read", "failed", "skipped"];

export const statusTone = (status) => TONES[status] || "";

export const statusOptions = (t, statuses) =>
  statuses.map((value) => ({ value, label: t(`cr_status_${value}`) }));

export const formatAmount = (value, locale) =>
  Number(value || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
