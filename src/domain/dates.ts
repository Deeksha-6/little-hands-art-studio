import type { IsoDate } from './types';

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toIso(d: Date): IsoDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parses an ISO date as a local calendar day (not UTC midnight, which shifts the day west of Greenwich). */
export function fromIso(s: IsoDate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDate(s: unknown): s is IsoDate {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toIso(fromIso(s)) === s;
}

export const today = (): IsoDate => toIso(new Date());

export function addDays(s: IsoDate, n: number): IsoDate {
  const d = fromIso(s);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

export const weekdayOf = (s: IsoDate) => fromIso(s).getDay();

export function formatDate(s: IsoDate | null, withYear = false): string {
  if (!s) return 'No date';
  const d = fromIso(s);
  const base = `${DAYS[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return withYear || d.getFullYear() !== new Date().getFullYear() ? `${base}, ${d.getFullYear()}` : base;
}

export function formatShort(s: IsoDate): string {
  const d = fromIso(s);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function formatTime(t: string): string {
  if (!/^\d{2}:\d{2}/.test(t)) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

/** The next `count` dates that fall on `weekday`, starting from `from` (inclusive). */
export function nextOnWeekday(weekday: number, from: IsoDate, count: number): IsoDate[] {
  const out: IsoDate[] = [];
  let d = from;
  while (weekdayOf(d) !== weekday) d = addDays(d, 1);
  for (let i = 0; i < count; i++) out.push(addDays(d, i * 7));
  return out;
}

/** The most recent date on or before `from` that falls on `weekday`. */
export function lastOnWeekday(weekday: number, from: IsoDate): IsoDate {
  let d = from;
  while (weekdayOf(d) !== weekday) d = addDays(d, -1);
  return d;
}

export function money(n: number): string {
  const r = Math.round(n * 100) / 100;
  return '$' + r.toLocaleString('en-US', { minimumFractionDigits: r % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
