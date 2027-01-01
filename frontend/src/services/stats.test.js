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
