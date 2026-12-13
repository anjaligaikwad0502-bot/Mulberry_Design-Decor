// Consultation slot rules. All dates are "YYYY-MM-DD" and all times are "HH:MM" in Indian time (IST).
// No built-in defaults: the Mulberry team enters the real working days and hours.
// Until they save them, clients cannot book.

const IST_MS = 5.5 * 3600 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isDate = (v) =>
  DATE_RE.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) &&
  new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
export const isTime = (v) => TIME_RE.test(v);

export function istNow() {
  const d = new Date(Date.now() + IST_MS);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dayNum = (date) => Math.floor(Date.parse(date + "T00:00:00Z") / 86400000);
export const weekday = (date) => new Date(date + "T00:00:00Z").getUTCDay();
export const addDays = (date, n) => {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Every bookable time on a date (before removing slots that are already taken).
export function slotsForDate(date, s, now = istNow()) {
  if (!isDate(date)) return [];
  const ahead = dayNum(date) - dayNum(now.date);
  if (ahead < 0 || ahead > s.maxAdvanceDays) return [];
  if (!s.days.includes(weekday(date)) || s.blocked.includes(date)) return [];

  const out = [];
  const end = toMin(s.end);
  const bs = s.breakStart && s.breakEnd ? toMin(s.breakStart) : null;
  const be = bs !== null ? toMin(s.breakEnd) : null;

  for (let m = toMin(s.start); m + s.slotMins <= end; m += s.slotMins) {
    if (bs !== null && m < be && m + s.slotMins > bs) continue; // overlaps the break
    if (ahead * 1440 + m - now.minutes < s.minNoticeHours * 60) continue; // too soon
    out.push(fmt(m));
  }
  return out;
}

// Validates settings sent by staff; returns a clean object or throws.
export function cleanSettings(input = {}) {
  const bad = (m) => {
    throw new Error(m);
  };
  const days = Array.isArray(input.days) ? [...new Set(input.days.map(Number))] : bad("Choose working days.");
  if (!days.length || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) bad("Choose working days.");
  if (!isTime(input.start) || !isTime(input.end) || toMin(input.start) >= toMin(input.end)) bad("Check start and end time.");
  if (input.slotMins === "" || input.slotMins == null) bad("Choose the slot length.");
  const slotMins = Number(input.slotMins);
  if (!Number.isInteger(slotMins) || slotMins < 15 || slotMins > 240) bad("Slot length must be 15-240 minutes.");
  let breakStart = "", breakEnd = "";
  if (input.breakStart || input.breakEnd) {
    if (!isTime(input.breakStart) || !isTime(input.breakEnd) || toMin(input.breakStart) >= toMin(input.breakEnd)) bad("Check break times.");
    breakStart = input.breakStart;
    breakEnd = input.breakEnd;
  }
  const blank = (v) => v === "" || v === null || v === undefined;
  if (blank(input.minNoticeHours) || blank(input.maxAdvanceDays)) bad("Fill in minimum notice and how far ahead clients can book.");
  const minNoticeHours = Number(input.minNoticeHours);
  const maxAdvanceDays = Number(input.maxAdvanceDays);
  if (!(minNoticeHours >= 0 && minNoticeHours <= 168)) bad("Minimum notice must be 0-168 hours.");
  if (!Number.isInteger(maxAdvanceDays) || maxAdvanceDays < 1 || maxAdvanceDays > 365) bad("Advance booking must be 1-365 days.");
  const blocked = (Array.isArray(input.blocked) ? input.blocked : []).filter(isDate).slice(0, 400);
  return { days, start: input.start, end: input.end, slotMins, breakStart, breakEnd, minNoticeHours, maxAdvanceDays, blocked: [...new Set(blocked)].sort() };
}
