const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-09" → "9 Dec 2026" (locale-independent, deterministic). */
export const formatDate = (iso: string): string => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`Expected a YYYY-MM-DD date, got "${iso}".`);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
};

/** Whole days between two YYYY-MM-DD dates (absolute). */
export const daysBetween = (a: string, b: string): number =>
  Math.round(Math.abs(Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);

const toUtc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** "2026-12-07" + 6 → "2026-12-13". */
export const addDays = (iso: string, days: number): string => fromUtc(toUtc(iso) + days * 86_400_000);

/** 0 = Monday … 6 = Sunday. */
export const weekday = (iso: string): number => (new Date(toUtc(iso)).getUTCDay() + 6) % 7;

/** "30 Nov – 6 Dec 2026" / "1–7 Dec 2026" / "29 Dec 2026 – 4 Jan 2027". */
export const formatDateRange = (start: string, end: string): string => {
  const [sy, sm] = start.split("-");
  const [ey, em] = end.split("-");
  const s = formatDate(start).split(" ");
  const e = formatDate(end);
  if (start === end) return e;
  if (sy !== ey) return `${formatDate(start)} – ${e}`;
  if (sm !== em) return `${s[0]} ${s[1]} – ${e}`;
  return `${s[0]}–${e}`;
};

const MONTHS_UPPER = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export type DateBlock = {
  /** Plain text, e.g. "14–16 JAN", "14 JAN", "29 DEC – 2 JAN". */
  text: string;
  /** Same month: one part { day: "14–16", month: "JAN" }. Across months: two parts, start and end. */
  parts: { day: string; month: string }[];
};

/** Date block for event rows: same month "14–16 JAN"; across months "29 DEC – 2 JAN". */
export const dateBlockText = (start: string, end: string): DateBlock => {
  const [, sm, sd] = start.split("-").map(Number);
  const [, em, ed] = end.split("-").map(Number);
  const sameMonth = sm === em && start.slice(0, 4) === end.slice(0, 4);
  if (sameMonth) {
    const day = start === end ? `${sd}` : `${sd}–${ed}`;
    return { text: `${day} ${MONTHS_UPPER[sm - 1]}`, parts: [{ day, month: MONTHS_UPPER[sm - 1] }] };
  }
  const parts = [
    { day: `${sd}`, month: MONTHS_UPPER[sm - 1] },
    { day: `${ed}`, month: MONTHS_UPPER[em - 1] },
  ];
  return { text: `${sd} ${parts[0].month} – ${ed} ${parts[1].month}`, parts };
};
