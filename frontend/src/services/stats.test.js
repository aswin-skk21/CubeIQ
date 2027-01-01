import test from 'node:test';
import assert from 'node:assert/strict';
import { getStats, trimmedAverage } from './stats.js';

test('standard trimmed averages drop one best and one worst', () => {
  const solves = [12, 8, 10, 20, 9].map(durationMs => ({ durationMs }));
  assert.equal(trimmedAverage(solves, 5), 31 / 3);
  assert.equal(trimmedAverage(solves, 12), null);
  const twelve = Array.from({ length: 12 }, (_, i) => ({ durationMs: i + 1 }));
  assert.equal(trimmedAverage(twelve, 12), 6.5);
});

test('latest, best, total and TPS', () => {
  assert.deepEqual(getStats([]), { latest: null, best: null, ao5: null, ao12: null, total: 0, tps: null });
  assert.equal(getStats([{ durationMs: 5000, tps: 4 }]).best, 5000);
});

test('invalid and unverified estimates are excluded from ranked statistics', () => {
  const solves = [{ durationMs: null, timingQuality: 'invalid' }, { durationMs: 1, timingQuality: 'browser-estimate' },
    { durationMs: 2, timingQuality: 'host-estimate' }, { durationMs: 12000, timingQuality: 'device', tps: 5 },
    { durationMs: 0 }, { durationMs: 13000 }];
  const stats = getStats(solves);
  assert.equal(stats.best, 12000);
  assert.equal(stats.latest, 12000);
  assert.equal(stats.total, 6);
  assert.equal(stats.ao5, null);
});
