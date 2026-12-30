// Ordnet jedem Termin die Farbe seines Google-Kalenders zu.
// Die App liefert die Kalenderliste mit Farben, vermerkt am Termin aber nicht den Kalender.
// Er wird deshalb aus den Google-Termindaten ermittelt.
const record = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const text = (value) => typeof value === "string" ? value.trim() : "";

// Farben, die in Google einzelnen Terminen gegeben werden können (colorId 1-11).
const EVENT_COLORS = {
  1: "#7986cb", 2: "#33b679", 3: "#8e24aa", 4: "#e67c73", 5: "#f6bf26", 6: "#f4511e",
  7: "#039be5", 8: "#616161", 9: "#3f51b5", 10: "#0b8043", 11: "#d50000",
};
// Googles Schnittstelle liefert für Kalender immer die alten Farbwerte.
// Diese Tabelle übersetzt sie in die Farben, die Google Kalender heute anzeigt.
const MODERN_COLORS = {
  "#ac725e": "#795548",
  "#d06b64": "#e67c73",
  "#f83a22": "#d50000",
  "#fa573c": "#f4511e",
  "#ff7537": "#ef6c00",
  "#ffad46": "#f09300",
  "#42d692": "#009688",
  "#16a765": "#0b8043",
  "#7bd148": "#7cb342",
  "#b3dc6c": "#c0ca33",
  "#fbe983": "#e4c441",
  "#fad165": "#f6bf26",
  "#92e1c0": "#33b679",
  "#9fe1e7": "#039be5",
  "#9fc6e7": "#4285f4",
  "#4986e7": "#3f51b5",
  "#9a9cff": "#7986cb",
  "#b99aff": "#b39ddb",
  "#c2c2c2": "#616161",
  "#cabdbf": "#a79b8e",
  "#cca6ac": "#ad1457",
  "#f691b2": "#d81b60",
  "#cd74e6": "#8e24aa",
  "#a47ae2": "#9e69af",
};
const modern = (color) => MODERN_COLORS[color.toLowerCase()] || color;

const SHORT_DOMAINS = {
  "gmail.com": "m",
  "group.calendar.google.com": "g",
  "import.calendar.google.com": "i",
  "group.v.calendar.google.com": "v",
};

function shortId(id) {
  const value = text(id).toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 0) return value;
  const domain = value.slice(at + 1);
  return `${value.slice(0, at)}@${SHORT_DOMAINS[domain] || domain}`;
}

// Der Terminlink enthält "Termin-ID Kalender-ID" in Base64.
function calendarFromLink(link) {
  try {
    const eid = new URL(link).searchParams.get("eid") || "";
    const decoded = atob(eid.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, ""));
    return decoded.split(" ")[1] || "";
  } catch {
    return "";
  }
}

function findCalendar(event, calendars) {
  const attendees = Array.isArray(event.attendees) ? event.attendees : [];
  const candidates = [
    event.calendarId,
    calendarFromLink(event.htmlLink),
    attendees.find((attendee) => attendee?.self)?.email,
    record(event.organizer).self ? event.organizer.email : "",
    record(event.organizer).email,
  ];
  for (const candidate of candidates) {
    const id = shortId(candidate);
    const match = id && calendars.find((calendar) => shortId(calendar.id) === id);
    if (match) return match;
  }
  return {};
}

// Farben, die sich kaum vom Hintergrund abheben, werden ersetzt.
function visible(color, dark) {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return color;
  const rgb = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  if (dark) return Math.max(...rgb) < 80 ? "#ffffff" : color;
  return Math.min(...rgb) > 225 ? "#616161" : color;
}

export function resolveGoogleEventColors(event, payload, dark = true) {
  const root = record(payload);
  const data = record(root.calendarData || record(root.meta).calendarData || root);
  const palette = record(data.colors || root.colors);
  const source = data.calendars || root.calendars;
  const calendars = Array.isArray(source)
    ? source.map(record)
    : Object.entries(record(source)).map(([id, calendar]) => ({ id, ...record(calendar) }));
  const calendar = event.calendar ? record(event.calendar) : findCalendar(event, calendars);
  return {
    color: visible(text(event.color) || text(event.backgroundColor)
      || text(record(record(palette.event)[event.colorId]).background)
      || EVENT_COLORS[event.colorId] || "", dark),
    calendarColor: visible(text(event.calendarColor) || modern(text(calendar.backgroundColor))
      || text(record(record(palette.calendar)[calendar.colorId]).background)
      || text(data.calendarColor), dark),
  };
}
