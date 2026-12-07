/** Money and date formats from the spec: $12,500, $1.2M, Dec 3, 2026, Dec 3, 2026, 2:15 PM. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Money from whole cents. Shown in whole dollars, or in millions with one decimal place. */
export function money(cents: number): string {
  const dollars = Math.round(cents / 100);
  if (Math.abs(dollars) >= 1_000_000) {
    return `$${(dollars / 1_000_000).toFixed(1)}M`;
  }
  return `$${dollars.toLocaleString("en-US")}`;
}

/** A calendar date such as "2026-12-03", shown as "Dec 3, 2026". */
export function date(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** A stored local date-time such as "2026-12-03T14:15:00", shown as "Dec 3, 2026, 2:15 PM". */
export function dateTime(iso: string): string {
  const [datePart, timePart = "00:00"] = iso.split("T");
  const [hours, minutes] = timePart.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${date(datePart)}, ${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

/** Whole percent, such as "75%". */
export function percent(value: number): string {
  return `${value}%`;
}

/** Money for chart axes: $60K, $1.2M. */
export function moneyShort(cents: number): string {
  const dollars = Math.round(cents / 100);
  if (Math.abs(dollars) >= 1_000_000) return `$${(dollars / 1_000_000).toFixed(1)}M`;
  if (Math.abs(dollars) >= 1_000) return `$${Math.round(dollars / 1_000)}K`;
  return `$${dollars}`;
}

/** A short calendar date such as "2026-12-02", shown as "Dec 2". */
export function shortDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}
