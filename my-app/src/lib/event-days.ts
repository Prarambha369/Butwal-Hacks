import { nptDayParts } from "@/lib/nepali-date";

/** Days of the given month (0-11) that an event covers, counted as Nepal days. */
export function eventDaysInMonth(
  events: { startDate: string; endDate?: string | null }[],
  year: number,
  month: number,
): Set<number> {
  const serial = (iso: string) => {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return null;
    const { y, m, day } = nptDayParts(at);
    return Date.UTC(y, m - 1, day);
  };
  const days = new Set<number>();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  for (const ev of events) {
    const start = serial(ev.startDate);
    if (start === null) continue;
    const end = Math.max(start, (ev.endDate && serial(ev.endDate)) || start);
    for (let d = 1; d <= daysInMonth; d++) {
      const at = Date.UTC(year, month, d);
      if (at >= start && at <= end) days.add(d);
    }
  }
  return days;
}
