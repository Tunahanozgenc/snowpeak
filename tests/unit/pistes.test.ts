import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePisteStatuses } from '../../src/lib/pistes.ts';

function localTime(hour: number, minute: number): Date {
  return new Date(Date.UTC(2026, 11, 14, hour - 3, minute));
}

function statusesAt(hour: number, minute: number) {
  return Object.fromEntries(
    resolvePisteStatuses(undefined, localTime(hour, minute), 'tr').map((piste) => [
      piste.id,
      { status: piste.status, hours: piste.hours },
    ])
  );
}

test('lift schedule follows Europe/Istanbul hours at open and close boundaries', () => {
  assert.equal(statusesAt(8, 29)['ejder-3200']?.status, 'closed');
  assert.equal(statusesAt(8, 30)['ejder-3200']?.status, 'open');
  assert.equal(statusesAt(16, 0)['gece-kayagi']?.status, 'night');
  assert.equal(statusesAt(16, 30)['ejder-3200']?.status, 'closed');
  assert.equal(statusesAt(16, 30)['ejder-3200']?.hours, 'Yarın 08:30');
  assert.equal(statusesAt(19, 59)['gece-kayagi']?.status, 'night');
  assert.equal(statusesAt(20, 0)['gece-kayagi']?.status, 'closed');
});

test('manual maintenance and wind overrides remain visible during operating hours', () => {
  const statuses = resolvePisteStatuses(
    { 'ejder-3200': 'maintenance', gondol: 'windy' },
    localTime(10, 0),
    'tr'
  );
  assert.equal(statuses.find((piste) => piste.id === 'ejder-3200')?.status, 'maintenance');
  assert.equal(statuses.find((piste) => piste.id === 'gondol')?.status, 'windy');
});
