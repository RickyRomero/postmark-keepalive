// Time-zone aware scheduling helpers built on Intl, so DST transitions in the
// target zone are handled without pulling in a date library.

const partsFormatter = new Map();

function formatterFor(timeZone) {
  let formatter = partsFormatter.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    partsFormatter.set(timeZone, formatter);
  }
  return formatter;
}

/** Wall-clock fields for an instant, as seen in `timeZone`. */
export function zonedParts(timestamp, timeZone) {
  const parts = {};
  for (const { type, value } of formatterFor(timeZone).formatToParts(timestamp)) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

/** Offset of `timeZone` from UTC, in milliseconds, at the given instant. */
function offsetAt(timestamp, timeZone) {
  const p = zonedParts(timestamp, timeZone);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - timestamp;
}

/** Instant at which the clock in `timeZone` reads the given wall-clock time. */
export function zonedTimeToTimestamp({ year, month, day, hour, minute }, timeZone) {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // First pass uses the offset near the target; the second settles cases where
  // the guess landed on the far side of a DST transition.
  const firstPass = asUtc - offsetAt(asUtc, timeZone);
  return asUtc - offsetAt(firstPass, timeZone);
}

const DAY_MS = 86_400_000;

/**
 * Next instant strictly after `after` at which it is `hour`:`minute` on the
 * given weekday (0 = Sunday) in `timeZone`.
 */
export function nextOccurrence(after, { timeZone, weekday, hour, minute }) {
  for (let dayOffset = 0; dayOffset <= 8; dayOffset++) {
    const { year, month, day } = zonedParts(after + dayOffset * DAY_MS, timeZone);
    // Date.UTC treats the local calendar date as UTC purely to read its weekday.
    if (new Date(Date.UTC(year, month - 1, day)).getUTCDay() !== weekday) continue;

    const timestamp = zonedTimeToTimestamp({ year, month, day, hour, minute }, timeZone);
    if (timestamp > after) return timestamp;
  }
  throw new Error('Could not find the next scheduled occurrence');
}
