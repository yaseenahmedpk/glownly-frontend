export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Makes a photo small enough for the server's upload limit. Rejects a file the browser cannot read. */
export async function shrinkImage(file, maxSize, type = "image/jpeg") {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (type === "image/jpeg") {
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("image"))), type, 0.85);
  });
}

const NUMBER = "(-?\\d{1,3}(?:\\.\\d+)?)";
// The place itself (!3d..!4d..) comes before the map's centre (@..), which can be elsewhere.
const PATTERNS = [
  new RegExp(`!3d${NUMBER}!4d${NUMBER}`),
  new RegExp(`[?&](?:q|query|destination|ll)=${NUMBER}(?:,|%2C)\\s*${NUMBER}`, "i"),
  new RegExp(`@${NUMBER},${NUMBER}`),
  new RegExp(`^\\(?${NUMBER}\\s*,\\s*${NUMBER}\\)?$`),
];

/** Reads "3.139, 101.687" or a full Google Maps link. Returns null when there is no position in it. */
export function parseCoordinates(text) {
  for (const pattern of PATTERNS) {
    const match = text.trim().match(pattern);
    if (!match) continue;
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (latitude && longitude && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
      return { latitude, longitude };
    }
  }
  return null;
}

export const isInMalaysia = ({ latitude, longitude }) =>
  latitude >= 0.8 && latitude <= 7.6 && longitude >= 99.5 && longitude <= 119.5;

/** Weekday name; 0 is Sunday, as in `closed_days`. */
export const weekdayName = (day, locale, weekday = "short") =>
  new Intl.DateTimeFormat(locale, { weekday }).format(new Date(2023, 0, 1 + day));

export const WEEK = [1, 2, 3, 4, 5, 6, 0];

export const TICK_FIELDS = ["audience", "facilities", "payment_methods", "languages"];

/** Services per category like in the customer app: A to Z, those without a category last under "". */
export const servicesByCategory = (services) => {
  const groups = new Map();
  for (const service of services) {
    const name = service.category || "";
    groups.set(name, [...(groups.get(name) || []), service]);
  }
  const rank = (name) => name.toLowerCase();
  return [...groups]
    .map(([name, items]) => ({ name, items }))
    .sort((a, b) => !a.name - !b.name || (rank(a.name) < rank(b.name) ? -1 : rank(a.name) > rank(b.name) ? 1 : 0));
};

/** The customer app opens every category of a list up to this long, only the first of a longer one. */
export const SHORT_SERVICE_LIST = 12;

/** The editable part of a listing as the API sends it, in the shape the form and the preview use. */
export const listingForm = ({ branch, listing }) => ({
  address_line_1: branch.address_line_1 || "",
  address_line_2: branch.address_line_2 || "",
  city: branch.city || "",
  postcode: branch.postcode || "",
  state_id: branch.state_id || "",
  latitude: Number(branch.latitude) || null,
  longitude: Number(branch.longitude) || null,
  location_confirmed: branch.location_confirmed,
  service_radius_km: branch.service_radius_km || "",
  closed_days: branch.closed_days,
  description: listing.description || "",
  consent: listing.consent,
  ...Object.fromEntries(TICK_FIELDS.map((field) => [field, [...listing[field]]])),
});

export const googleMapsLink = ({ latitude, longitude }) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
