// Coupon dates are stored in UTC. The form and the listings work in the user's local time.

const pad = (number) => String(number).padStart(2, "0");

/** Local "YYYY-MM-DD" + "HH:mm" form values -> UTC ISO string for the API. */
export const toUtcIso = (date, time) =>
  new Date(`${date}T${time}:00`).toISOString();

/** API date -> local "YYYY-MM-DD" for a date input. */
export const toDateInput = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** API date -> local "HH:mm" for a time input. */
export const toTimeInput = (value) => {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** API date -> local date for display, e.g. "31 Dec 2026". */
export const formatCouponDate = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
