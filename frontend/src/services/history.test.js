import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSolves, saveSolves, exportSolves } from './history.js';

test('persists, deletes, and exports solve records', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  const solves = [{ id: 'one', scramble: 'R', date: '2026-12-30T00:00:00.000Z', durationMs: 14540, tps: 3,
    moves: [{ move: 'R', cubeTimestamp: 10 }], rawTelemetry: [] }];
  saveSolves(solves, storage);
  assert.deepEqual(loadSolves(storage), [{ ...solves[0], moveCount: 1, htmCount: 1, qtmCount: 1, tps: 0.07 }]);
  saveSolves([], storage);
  assert.deepEqual(loadSolves(storage), []);
  assert.deepEqual(JSON.parse(exportSolves(solves)).solves, solves);
});

test('corrupt stored data is ignored', () => {
  assert.deepEqual(loadSolves({ getItem: () => '{bad' }), []);
  assert.deepEqual(loadSolves({ getItem: () => '[{"id":"incomplete","durationMs":100}]' }), []);
});
