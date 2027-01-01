import test from 'node:test';
import assert from 'node:assert/strict';
import { AnimationQueue } from './animationQueue.js';

test('batched moves animate in order and queue catches up', () => {
  const played = [];
  const timers = new Map();
  let id = 0;
  const player = { experimentalAddMove: move => played.push(move), set alg(value) { played.push(`reset:${value}`); }, set timestamp(value) { played.push(`time:${value}`); } };
  const queue = new AnimationQueue(player, { schedule: (fn, delay) => { timers.set(++id, { fn, delay }); return id; }, cancel: key => timers.delete(key) });
  queue.add(['R', 'U', 'F', 'L2']);
  assert.deepEqual(played, ['R']);
  while (timers.size) { const [key, timer] = timers.entries().next().value; timers.delete(key); timer.fn(); }
  assert.deepEqual(played, ['R', 'U', 'F', 'L2']);
  assert.equal(player.tempoScale, 1);
});

test('reset drops queued moves and starts from a clean cube', () => {
  const played = [];
  const timers = new Map();
  let id = 0;
  const player = { experimentalAddMove: move => played.push(move), set alg(value) { played.push(`reset:${value}`); }, set timestamp(value) { played.push(`time:${value}`); } };
  const queue = new AnimationQueue(player, { schedule: fn => { timers.set(++id, fn); return id; }, cancel: key => timers.delete(key) });
  queue.add(['R', 'U']);
  queue.reset();
  queue.add(['F']);
  assert.deepEqual(played, ['R', 'reset:', 'time:end', 'F']);
  assert.equal(timers.size, 1);
});

test('rapid incoming moves accelerate an active animation', () => {
  const delays = [];
  const timers = new Map();
  let id = 0;
  const player = { experimentalAddMove: () => {} };
  const queue = new AnimationQueue(player, { schedule: (fn, delay) => { delays.push(delay); timers.set(++id, fn); return id; }, cancel: key => timers.delete(key) });
  queue.add(['R']);
  queue.add(['U', 'F', 'L', 'B', 'D']);
  assert.equal(player.tempoScale, 6);
  assert.ok(delays[1] < delays[0]);
  assert.equal(timers.size, 1);
});
