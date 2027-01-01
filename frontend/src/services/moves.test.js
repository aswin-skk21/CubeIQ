import test from 'node:test';
import assert from 'node:assert/strict';
import { countMoves } from './moves.js';

const events = (moves, times) => moves.map((move, index) => ({ move, cubeTimestamp: times[index] }));

test('HTM combines nearby same-direction quarters on each face', () => {
  assert.deepEqual(countMoves(events(['U', 'U', "R'", "R'", 'L2', "B'", "B'"], [0, 100, 200, 280, 400, 500, 570])), { htm: 4, qtm: 8 });
});

test('HTM keeps different faces, opposite directions and paused turns separate', () => {
  assert.deepEqual(countMoves(events(['U', 'R', 'U', "U'", 'L', 'L'], [0, 50, 100, 150, 200, 800])), { htm: 6, qtm: 6 });
});

test('four quarter turns count as two HTM moves', () => {
  assert.deepEqual(countMoves(events(['B', 'B', 'B', 'B'], [0, 50, 100, 150])), { htm: 2, qtm: 4 });
});
