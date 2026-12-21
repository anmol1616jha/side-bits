/**
 * Time-zone helpers built on Intl only, so the event's times read the same for everyone
 * whatever their laptop's clock is set to.
 */

function zoneParts(date: Date, timeZone: string): Record<string, number> {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const out: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") out[part.type] = Number(part.value);
  }
  return out;
}

/** Milliseconds the zone is ahead of UTC at `date`. */
function zoneOffset(date: Date, timeZone: string): number {
  const p = zoneParts(date, timeZone);
  const asUtc = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-24T11:15" read as a wall-clock time in `timeZone` → ISO string in UTC. */
export function zonedInputToIso(local: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) throw new Error(`Invalid local date-time: ${local}`);
  const [, y, mo, d, h, mi] = match.map(Number) as number[];
  const guess = Date.UTC(y!, mo! - 1, d!, h!, mi!);
  let result = guess - zoneOffset(new Date(guess), timeZone);
  // A second pass settles times near a daylight-saving change.
  result = guess - zoneOffset(new Date(result), timeZone);
  return new Date(result).toISOString();
}

/** ISO string → "2026-12-24T11:15" in `timeZone`, for a datetime-local input. */
export function isoToZonedInput(iso: string, timeZone: string): string {
  const p = zoneParts(new Date(iso), timeZone);
  const pad = (n: number | undefined) => String(n ?? 0).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}

/** "Thu 24 Dec, 11:15 AM" in the event's time zone. */
export function formatEventTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}
