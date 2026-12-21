import { Job } from '../types';

/** Lowercase and collapse spaces. */
const norm = (s: string | undefined | null) => (s || '').toString().toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (s: string | undefined | null) => (s || '').toString().replace(/\D/g, '');

/** "21/12", "21-12-2026", "21.12.26", "2026-12-21" → { day, month, year? } */
const parseDateToken = (tok: string): { d: number; m: number; y?: number } | null => {
  let m = tok.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = tok.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?$/);
  if (m) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : undefined;
    return { d: +m[1], m: +m[2], y };
  }
  return null;
};

/** Job dates are saved as local "2026-12-21 14:05"; read the day part directly (Safari can't parse that form). */
const dayOf = (value: string | undefined): { y: number; m: number; d: number } | null => {
  if (!value) return null;
  const m = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  const dt = new Date(value);
  if (isNaN(dt.getTime())) return null;
  return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate() };
};

const sameDay = (value: string | undefined, t: { d: number; m: number; y?: number }) => {
  const day = dayOf(value);
  if (!day) return false;
  return day.d === t.d && day.m === t.m && (t.y === undefined || day.y === t.y);
};

/**
 * One search used everywhere: job card number (full or just its digits), customer name,
 * phone, device brand + model, IMEI/serial, category, and dates typed as 21/12 or 21-12-2026.
 * Every word typed must match something, so "apple 13 rahul" narrows down.
 */
export const jobMatchesQuery = (job: Job, query: string): boolean => {
  const q = norm(query);
  if (!q) return true;
  const hay = norm(
    [
      job.jobNumber,
      job.customerName,
      job.customerPhone,
      job.deviceBrand,
      job.deviceModel,
      `${job.deviceBrand} ${job.deviceModel}`,
      job.serialOrImei,
      job.category,
      job.assignedTechnicianName,
    ].join(' | ')
  );
  const jobDigits = digits(job.jobNumber);
  const phoneDigits = digits(job.customerPhone);
  return q.split(' ').every((tok) => {
    const date = parseDateToken(tok);
    if (date) return sameDay(job.receivedDate, date) || sameDay(job.deliveredDate, date) || sameDay(job.completedDate, date);
    if (hay.includes(tok)) return true;
    if (/^\d+$/.test(tok)) {
      // plain number: part of the job card number or the phone
      return jobDigits.includes(tok) || phoneDigits.includes(tok);
    }
    return false;
  });
};

export type DatePreset = 'all' | 'today' | 'yesterday' | 'week' | 'month' | 'custom';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const toInputDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** From/to (yyyy-mm-dd, inclusive) for a quick date button. */
export const presetRange = (preset: DatePreset): { from: string; to: string } => {
  const today = startOfDay(new Date());
  if (preset === 'today') return { from: toInputDate(today), to: toInputDate(today) };
  if (preset === 'yesterday') {
    const y = new Date(today); y.setDate(y.getDate() - 1);
    return { from: toInputDate(y), to: toInputDate(y) };
  }
  if (preset === 'week') {
    const s = new Date(today); s.setDate(s.getDate() - ((s.getDay() + 6) % 7)); // Monday
    return { from: toInputDate(s), to: toInputDate(today) };
  }
  if (preset === 'month') return { from: toInputDate(new Date(today.getFullYear(), today.getMonth(), 1)), to: toInputDate(today) };
  return { from: '', to: '' };
};

/** Received date of the job falls within from..to (both optional, inclusive). */
export const jobInDateRange = (job: Job, from: string, to: string): boolean => {
  if (!from && !to) return true;
  const d = dayOf(job.receivedDate);
  if (!d) return false;
  const day = `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
};
