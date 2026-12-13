/**
 * The value inside a scanned QR code. Remaken codes are plain text; a link or a
 * JSON object is also understood, with the same rules as the mobile app.
 */
export const readScanCode = (raw, keys) => {
  const text = String(raw ?? "").trim();

  if (text.startsWith("{")) {
    try {
      const values = JSON.parse(text);
      const key = keys.find((name) => values[name]);
      if (key) return String(values[key]).trim();
    } catch {
      // Not JSON after all: use the text itself.
    }
  }

  if (text.includes("://")) {
    try {
      const { searchParams, pathname } = new URL(text);
      const key = keys.find((name) => searchParams.get(name));
      return (key ? searchParams.get(key) : pathname.split("/").filter(Boolean).pop() || text).trim();
    } catch {
      return text;
    }
  }

  return text;
};
