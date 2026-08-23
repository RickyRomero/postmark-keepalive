import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextOccurrence, zonedParts } from './schedule.js';

const PACIFIC = { timeZone: 'America/Los_Angeles', weekday: 0, hour: 6, minute: 0 };

function pacificString(timestamp) {
  const p = zonedParts(timestamp, 'America/Los_Angeles');
  const pad = (n) => String(n).padStart(2, '0');
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

test('finds the coming Sunday from a weekday', () => {
  // Wednesday 2026-08-19, 12:00 Pacific.
  const from = Date.parse('2026-08-19T19:00:00Z');
  assert.equal(pacificString(nextOccurrence(from, PACIFIC)), '2026-08-23 06:00');
});

test('skips to the next week when Sunday 06:00 has already passed', () => {
  // Sunday 2026-08-23, 06:00:01 Pacific — one second late.
  const from = Date.parse('2026-08-23T13:00:01Z');
  assert.equal(pacificString(nextOccurrence(from, PACIFIC)), '2026-08-30 06:00');
});

test('fires at 06:00 local on the Sunday the clocks spring forward', () => {
  // DST begins 2026-03-08 at 02:00 Pacific; 06:00 PDT is 13:00 UTC.
  const from = Date.parse('2026-03-07T12:00:00Z');
  const next = nextOccurrence(from, PACIFIC);
  assert.equal(pacificString(next), '2026-03-08 06:00');
  assert.equal(new Date(next).toISOString(), '2026-03-08T13:00:00.000Z');
});

test('fires at 06:00 local on the Sunday the clocks fall back', () => {
  // DST ends 2026-11-01 at 02:00 Pacific; 06:00 PST is 14:00 UTC.
  const from = Date.parse('2026-10-31T12:00:00Z');
  const next = nextOccurrence(from, PACIFIC);
  assert.equal(pacificString(next), '2026-11-01 06:00');
  assert.equal(new Date(next).toISOString(), '2026-11-01T14:00:00.000Z');
});

test('always lands exactly one week apart in local time', () => {
  let cursor = Date.parse('2026-01-01T00:00:00Z');
  for (let i = 0; i < 104; i++) {
    const next = nextOccurrence(cursor, PACIFIC);
    const parts = zonedParts(next, 'America/Los_Angeles');
    assert.equal(parts.hour, 6);
    assert.equal(parts.minute, 0);
    assert.equal(new Date(next).getUTCDay(), new Date(next - 6 * 3600_000).getUTCDay());
    cursor = next;
  }
});
