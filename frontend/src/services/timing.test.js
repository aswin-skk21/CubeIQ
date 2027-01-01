import test from 'node:test';
import assert from 'node:assert/strict';
import { measureTiming, isTimingEligible } from './timing.js';

test('valid device timing is ranked', () => {
  const timing = measureTiming([{ cubeTimestamp: 10 }, { cubeTimestamp: 110 }]);
  assert.deepEqual(timing, { durationMs: 100, clock: 'cubeTimestamp', timingQuality: 'device' });
  assert.equal(isTimingEligible(timing), true);
});

test('clock regressions and repeated values fall back to unranked estimates', () => {
  const timing = measureTiming([
    { cubeTimestamp: 100, localTimestamp: 10, browserTimestamp: 1 },
    { cubeTimestamp: 90, localTimestamp: 10, browserTimestamp: 2 },
    { cubeTimestamp: 200, localTimestamp: 20, browserTimestamp: 3 },
  ]);
  assert.equal(timing.timingQuality, 'browser-estimate');
  assert.equal(isTimingEligible(timing), false);
});

test('one move or no positive interval is invalid, not a zero-second PB', () => {
  for (const moves of [[{ cubeTimestamp: 10 }], [{ cubeTimestamp: 10 }, { cubeTimestamp: 10 }]]) {
    const timing = measureTiming(moves);
    assert.equal(timing.durationMs, null);
    assert.equal(isTimingEligible(timing), false);
  }
});
