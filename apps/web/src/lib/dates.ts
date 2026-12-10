const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function dayLabel(date: Date, now = new Date()): string {
  if (sameDay(date, now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";
  const day = `${date.getDate()} ${months[date.getMonth()]}`;
  return date.getFullYear() === now.getFullYear()
    ? day
    : `${day} ${date.getFullYear()}`;
}

/** e.g. "Today · 16:32", "9 Dec · 16:32", "9 Dec 2025 · 16:32" */
export function formatDateTime(
  value: string | Date | null | undefined,
): string {
  const date = toDate(value);
  if (!date) return "";
  return `${dayLabel(date)} · ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Date-only friendly form for ETAs / day stamps. */
export function formatDate(value: string | Date | null | undefined): string {
  const date = toDate(value);
  if (!date) return "";
  return dayLabel(date);
}

export function formatLastUpdate(
  value: string | Date | null | undefined,
): string {
  const formatted = formatDateTime(value);
  return formatted ? `Updated ${formatted}` : "";
}
