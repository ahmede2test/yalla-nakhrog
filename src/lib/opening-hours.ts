// Structured opening hours (optional per place) + open-now computation.
// Hours are stored as {always24?, from?, to?, days?} with ISO weekdays
// (Mon=1 … Sun=7). "Open now" is computed in the Africa/Cairo timezone and
// only shown when the owner actually filled structured hours — the free-text
// hours field is never guessed from.
export type OpeningHours = {
  always24?: boolean;
  from?: string; // "HH:MM" 24h
  to?: string; // "HH:MM" 24h; <= from means past midnight
  days?: number[]; // ISO weekdays 1..7; empty/absent = every day
} | null;

export type OpenStatus = { state: 'always' | 'open' | 'closed' | 'unknown'; label: string };

const DAY_NAMES: Record<number, string> = {
  1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 4: 'الخميس', 5: 'الجمعة', 6: 'السبت', 7: 'الأحد',
};
const WEEKDAY_TO_ISO: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function hhmmToMinutes(value?: string): number | null {
  if (!value) return null;
  // Owners commonly write midnight closing as "24:00" (e.g. via CSV/API);
  // the time input never produces it, but stored data may contain it.
  if (value === '24:00') return 1440;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function computeOpenStatus(hours: OpeningHours | undefined, now: Date = new Date()): OpenStatus {
  if (!hours) return { state: 'unknown', label: '' };
  if (hours.always24) return { state: 'always', label: 'مفتوح ٢٤ ساعة' };
  const from = hhmmToMinutes(hours.from);
  const to = hhmmToMinutes(hours.to);
  if (from === null || to === null) return { state: 'unknown', label: '' };

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const todayIso = WEEKDAY_TO_ISO[get('weekday')] ?? 0;
  const yesterdayIso = todayIso === 1 ? 7 : todayIso - 1;
  const nowMinutes = (Number(get('hour')) % 24) * 60 + Number(get('minute'));

  const allowed = new Set((hours.days ?? []).filter((d) => d >= 1 && d <= 7));
  const dayAllowed = (iso: number) => allowed.size === 0 || allowed.has(iso);

  let open: boolean;
  if (from < to) {
    open = dayAllowed(todayIso) && nowMinutes >= from && nowMinutes < to;
  } else {
    // Overnight (or 24h span): opens today evening, closes after midnight.
    open = (dayAllowed(todayIso) && nowMinutes >= from) || (dayAllowed(yesterdayIso) && nowMinutes < to);
  }
  return open ? { state: 'open', label: 'مفتوح الآن' } : { state: 'closed', label: 'مغلق الآن' };
}

export function describeOpeningHours(hours: OpeningHours | undefined): string {
  if (!hours) return '';
  if (hours.always24) return 'مفتوح على مدار الساعة (٢٤ ساعة)';
  const { from, to, days } = hours;
  if (!from || !to) return '';
  const range = `من ${from} إلى ${to}`;
  const list = [...new Set((days ?? []).filter((d) => d >= 1 && d <= 7))].sort();
  if (!list.length || list.length === 7) return `كل الأيام ${range}`;
  return `${list.map((d) => DAY_NAMES[d]).join('، ')} ${range}`;
}
