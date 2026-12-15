/**
 * Pennsylvania's regular election calendar:
 * - Primary: 3rd Tuesday in May; 4th Tuesday in April in presidential years.
 * - General / municipal: the Tuesday after the first Monday in November, every year.
 * Special elections and one-off date changes are not covered, so the UI always links to vote.phila.gov.
 */
export type Election = { name: 'Primary Election' | 'General Election'; date: Date };

function nthWeekday(year: number, month: number, weekday: number, n: number): Date {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + offset + (n - 1) * 7));
}

export function electionsInYear(year: number): Election[] {
  const presidential = year % 4 === 0;
  const primary = presidential ? nthWeekday(year, 3, 2, 4) : nthWeekday(year, 4, 2, 3);
  const firstMonday = nthWeekday(year, 10, 1, 1);
  const general = new Date(firstMonday.getTime() + 86_400_000);
  return [
    { name: 'Primary Election', date: primary },
    { name: 'General Election', date: general },
  ];
}

/** The next regular election on or after `today` (compared by calendar date). */
export function nextElection(today: Date = new Date()): Election {
  const day = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    const hit = electionsInYear(year).find((e) => e.date.getTime() >= day);
    if (hit) return hit;
  }
  return electionsInYear(today.getFullYear() + 1)[0];
}

export const formatElectionDate = (d: Date, locale = 'en-US') =>
  d.toLocaleDateString(locale, { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
