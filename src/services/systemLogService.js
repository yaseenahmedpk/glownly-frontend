import API from "./api";

// The backend's Laravel log files, date by date (super admins only).
// Not the activity log (activityLogService), which records what users did.
const BASE_URL = "/v1/admin/super-admin/system-logs";

/** Every date that has entries, newest first, with its counts per level. */
export const getSystemLogDates = () => API.get(`${BASE_URL}/dates`);

/** One page of a date's entries: `{ date, levels[], search, sort, page, per_page }`. */
export const getSystemLogs = (params) => API.get(BASE_URL, { params });

/** One entry in full: stack trace, context and the raw text. */
export const getSystemLogEntry = (file, offset) => API.get(`${BASE_URL}/entry`, { params: { file, offset } });
