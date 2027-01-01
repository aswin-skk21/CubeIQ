import test from 'node:test';
import assert from 'node:assert/strict';
import { getPuzzle } from './scramble.js';
import { CubeSession } from './session.js';
import { SOLVED_FACELETS } from './cubeState.js';

async function setup(scramble = 'R U') {
  const solves = [];
  const session = new CubeSession(await getPuzzle(), () => {}, solve => solves.push(solve));
  session.newScramble(scramble);
  session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 0 });
  return { session, solves };
}
function move(session, notation, serial, time = serial * 100) {
  session.receive({ type: 'MOVE', move: notation, serial, cubeTimestamp: time, localTimestamp: time, timestamp: time });
}

test('incrementally reconstructs state and verifies the exact scramble', async () => {
  const { session } = await setup();
  move(session, 'R', 1);
  assert.equal(session.phase, 'SCRAMBLING');
  move(session, "U'", 2);
  assert.equal(session.phase, 'SCRAMBLING');
  move(session, 'U2', 3);
  assert.equal(session.phase, 'READY');
  assert.equal(session.scrambleMoves.length, 3);
  assert.equal(session.solveMoves.length, 0);
});

test('rapid batched moves create one solve and preserve telemetry', async () => {
  const { session, solves } = await setup();
  for (const [notation, serial] of [['R', 1], ['U', 2], ["U'", 3], ["R'", 4]]) move(session, notation, serial);
  assert.equal(session.phase, 'FINISHED');
  assert.equal(solves.length, 1);
  assert.equal(solves[0].durationMs, 100);
  assert.equal(solves[0].moveCount, 2);
  assert.equal(solves[0].scrambleMoves.length, 2);
  assert.equal(solves[0].rawTelemetry.length, 5);
  move(session, 'R', 5);
  assert.equal(solves.length, 1);
});

test('duplicate and missing serials do not create false solves', async () => {
  const { session, solves } = await setup('R');
  move(session, 'R', 1);
  assert.equal(session.phase, 'READY');
  move(session, "R'", 1);
  assert.equal(session.phase, 'READY');
  move(session, "R'", 3);
  assert.equal(session.needsSync, true);
  assert.equal(solves.length, 0);
});

test('manual sync requires reported solved state and restarts reconstruction', async () => {
  const { session } = await setup('R');
  move(session, 'U', 1);
  assert.equal(session.sync('not solved'), false);
  session.requestSync();
  session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 1 });
  assert.equal(session.needsSync, false);
  assert.equal(session.scrambleMoves.length, 0);
  move(session, 'R', 2);
  assert.equal(session.phase, 'READY');
});

test('reported solved status discrepancy is detected', async () => {
  const { session } = await setup('R');
  move(session, 'R', 1);
  session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 1 });
  assert.equal(session.discrepancy, true);
});

test('an unsolved initial report is not a local state discrepancy', async () => {
  const session = new CubeSession(await getPuzzle(), () => {}, () => {});
  session.newScramble('R');
  session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 10 });
  assert.equal(session.needsSync, true);
  assert.equal(session.discrepancy, false);
});

test('consecutive solves retain the previous time until next solve starts', async () => {
  const { session, solves } = await setup('R');
  move(session, 'R', 1);
  move(session, "R'", 2);
  assert.equal(solves.length, 1);
  session.newScramble('U');
  assert.equal(session.lastTime, null);
  move(session, 'U', 3);
  assert.equal(session.phase, 'READY');
  move(session, "U'", 4);
  assert.equal(solves.length, 2);
});

test('disconnect and reconnect require a fresh solved sync', async () => {
  const { session } = await setup('R');
  move(session, 'R', 1);
  session.disconnect();
  assert.equal(session.needsSync, true);
  move(session, "R'", 2);
  assert.equal(session.solveMoves.length, 0);
  session.requestSync();
  session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 2 });
  move(session, 'R', 3);
  assert.equal(session.phase, 'READY');
});

test('falls back to host timestamps when cube times are absent', async () => {
  const { session, solves } = await setup('R U');
  move(session, 'R', 1); move(session, 'U', 2);
  session.receive({ type: 'MOVE', move: "U'", serial: 3, cubeTimestamp: null, localTimestamp: 1000, timestamp: 1000 });
  session.receive({ type: 'MOVE', move: "R'", serial: 4, cubeTimestamp: null, localTimestamp: 1200, timestamp: 1200 });
  assert.equal(solves[0].durationMs, 200);
  assert.equal(solves[0].timingClock, 'localTimestamp');
});

test('buffers moves while the next scramble is generated', async () => {
  const { session, solves } = await setup('R U');
  move(session, 'R', 1); move(session, 'U', 2);
  move(session, "U'", 3); move(session, "R'", 4);
  assert.equal(solves.length, 1);
  session.clearTarget();
  move(session, 'U', 5);
  assert.equal(session.phase, 'FINISHED');
  session.newScramble('U');
  assert.equal(session.phase, 'READY');
  assert.equal(session.scrambleMoves.length, 1);
  move(session, "U'", 6);
  assert.equal(solves.length, 2);
  assert.equal(solves[1].scrambleMoves[0].serial, 5);
});

test('a facelet serial ahead of recovered moves does not discard them', async () => {
  const { session, solves } = await setup('R U');
  move(session, 'R', 1);
  session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 2 });
  assert.equal(session.needsSync, false);
  move(session, 'U', 2);
  assert.equal(session.phase, 'READY');
  assert.equal(solves.length, 0);
});

test('unsolved firmware report still allows live moves before synchronization', async () => {
  const session = new CubeSession(await getPuzzle(), () => {}, () => {});
  session.newScramble('R');
  session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 7 });
  move(session, 'R', 8);
  assert.equal(session.needsSync, true);
  assert.equal(session.snapshot().displayMoves.length, 1);
  assert.equal(session.scrambleMoves.length, 1);
  assert.equal(session.phase, 'SCRAMBLING');
});

test('moves buffered during scramble generation replay while unsynchronized', async () => {
  const session = new CubeSession(await getPuzzle(), () => {}, () => {});
  session.receive({ type: 'MOVE', move: 'R', serial: 1 });
  assert.equal(session.queuedEvents.length, 1);
  session.newScramble('R');
  assert.deepEqual(session.snapshot().displayMoves.map(item => item.move), ['R']);
  assert.equal(session.needsSync, true);
});

test('explicit solved confirmation overrides unsolved firmware facelets', async () => {
  const session = new CubeSession(await getPuzzle(), () => {}, () => {});
  session.newScramble('R');
  session.requestSync();
  session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 12 });
  assert.equal(session.needsSync, true);
  assert.equal(session.sync(undefined, { confirmedSolved: true }), true);
  move(session, 'R', 13);
  assert.equal(session.phase, 'READY');
  session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 13 });
  assert.equal(session.needsSync, false);
  move(session, "R'", 14);
  assert.equal(session.phase, 'FINISHED');
});

test('a serial gap disables timing but keeps rendering later moves in order', async () => {
  const { session, solves } = await setup('R U');
  move(session, 'R', 1);
  move(session, 'U', 3);
  assert.equal(session.needsSync, true);
  assert.deepEqual(session.snapshot().displayMoves.map(item => item.move), ['R', 'U']);
  assert.equal(session.phase, 'SCRAMBLING');
  move(session, "U'", 4);
  assert.deepEqual(session.snapshot().displayMoves.map(item => item.move), ['R', 'U', "U'"]);
  assert.equal(solves.length, 0);
});

test('recovered moves fall back to the browser clock when telemetry clocks repeat', async () => {
  const { session, solves } = await setup('R U');
  move(session, 'R', 1); move(session, 'U', 2);
  session.receive({ type: 'MOVE', move: "U'", serial: 3, timestamp: 1000, localTimestamp: null, cubeTimestamp: null });
  session.receive({ type: 'MOVE', move: "R'", serial: 4, timestamp: 1000, localTimestamp: null, cubeTimestamp: null });
  assert.equal(solves.length, 1);
  assert.equal(solves[0].timingClock, 'browserTimestamp');
  assert.equal(solves[0].timingQuality, 'browser-estimate');
});

test('accepts consecutive serials over the eight-bit boundary', async () => {
  const solves = [];
  const session = new CubeSession(await getPuzzle(), () => {}, solve => solves.push(solve));
  session.newScramble('R U');
  session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 255 });
  move(session, 'R', 256); move(session, 'U', 257);
  assert.equal(session.phase, 'READY');
  move(session, "U'", 258); move(session, "R'", 259);
  assert.equal(solves.length, 1);
});

test('double scramble turns accept either direction and show partial progress', async () => {
  const { session } = await setup('U2 R2');
  move(session, "U'", 1);
  assert.equal(session.snapshot().scrambleProgress.partial, -1);
  move(session, "U'", 2);
  assert.equal(session.snapshot().scrambleProgress.completed, 1);
  move(session, 'R2', 3);
  assert.equal(session.phase, 'READY');
  assert.equal(session.snapshot().scrambleProgress.completed, 2);
});

test('incorrect moves build an undo stack and tracking resumes after correction', async () => {
  const { session } = await setup('R U');
  move(session, 'F', 1);
  move(session, 'L', 2);
  assert.deepEqual(session.snapshot().undoMoves, ["L'", "F'"]);
  move(session, "L'", 3);
  assert.deepEqual(session.snapshot().undoMoves, ["F'"]);
  move(session, "F'", 4);
  assert.deepEqual(session.snapshot().undoMoves, []);
  move(session, 'R', 5);
  assert.equal(session.snapshot().scrambleProgress.completed, 1);
});

test('mathematically equivalent scramble route arms the timer', async () => {
  const { session } = await setup('R L');
  move(session, 'L', 1);
  assert.deepEqual(session.snapshot().undoMoves, ["L'"]);
  move(session, 'R', 2);
  assert.equal(session.phase, 'READY');
  assert.equal(session.snapshot().scrambleProgress.completed, 2);
});

test('solve stores HTM and QTM while preserving each Bluetooth event', async () => {
  const { session, solves } = await setup('R2');
  move(session, 'R', 1); move(session, 'R', 2);
  move(session, "R'", 3); move(session, "R'", 4);
  assert.equal(solves[0].htmCount, 1);
  assert.equal(solves[0].qtmCount, 2);
  assert.equal(solves[0].moves.length, 2);
  assert.equal(solves[0].rawTelemetry.length, 5);
});

test('unsolved response to manual sync never reports success', async () => {
  const { session } = await setup('R');
  move(session, 'R', 1);
  session.requestSync();
  const result = session.receive({ type: 'FACELETS', facelets: 'unsolved', serial: 1 });
  assert.equal(result.syncResult, 'confirmation-required');
  assert.equal(session.needsSync, true);
  assert.equal(session.phase, 'SCRAMBLING');
});

test('manual sync does not rewind serial after a stale facelets report', async () => {
  const { session } = await setup('R');
  move(session, 'U', 1);
  move(session, "U'", 2);
  session.requestSync();
  const result = session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 1 });
  assert.equal(result.syncResult, 'confirmation-required');
  assert.equal(session.sync(undefined, { confirmedSolved: true }), true);
  assert.equal(session.lastSerial, 2);
  move(session, 'R', 3);
  assert.equal(session.needsSync, false);
  assert.equal(session.phase, 'READY');
});

test('reconnect clears serial state from previous connection', async () => {
  const { session } = await setup('R');
  move(session, 'U', 1);
  session.disconnect();
  session.requestSync();
  assert.equal(session.receive({ type: 'FACELETS', facelets: SOLVED_FACELETS, serial: 0 }).syncResult, 'synchronized');
  move(session, 'R', 1);
  assert.equal(session.phase, 'READY');
});

test('single-move solve preserves telemetry without recording zero time', async () => {
  const { session, solves } = await setup('R');
  move(session, 'R', 1);
  move(session, "R'", 2);
  assert.equal(solves[0].durationMs, null);
  assert.equal(solves[0].timingQuality, 'invalid');
  assert.equal(solves[0].moves.length, 1);
});
