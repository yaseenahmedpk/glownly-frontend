// Pill colour of a contact message's follow-up status (classes from tables.css).
const TONES = {
  new: "is-warning",
  replied: "is-success",
};

export const contactStatusTone = (status) => TONES[status] || "";
