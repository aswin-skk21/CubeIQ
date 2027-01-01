import { advancePattern, isReportedSolved, samePattern } from './cubeState.js';
import { countMoves, notationFor } from './moves.js';
import { advanceScrambleProgress, initialScrambleProgress, requiredUndo, scrambleTokens } from './scrambleTracker.js';

import { measureTiming } from './timing.js';
const rawEvent = event => ({ ...event, receivedAt: event.receivedAt ?? Date.now() });
const validTime = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const debug = (message, details) => console.debug('[CubeSession]', message, details);

// Compare serials using the same rollover convention as the move stream.
function serialDifference(next, previous) {
  const modulus = Math.max(next, previous) > 255 ? 65536 : 256;
  return { modulus, difference: (next - previous + modulus) % modulus };
}
function isOlderSerial(next, previous) {
  if (!Number.isInteger(next) || !Number.isInteger(previous)) return false;
  const { modulus, difference } = serialDifference(next, previous);
  return difference > modulus / 2;
}

export class CubeSession {
  constructor(puzzle, onChange, onSolve) {
    this.puzzle = puzzle;
    this.solved = puzzle.defaultPattern();
    this.pattern = this.solved;
    this.onChange = onChange;
    this.onSolve = onSolve;
    this.phase = 'SCRAMBLING';
    this.scramble = '';
    this.target = null;
    this.scrambleMoves = [];
    this.scrambleProgress = initialScrambleProgress();
    this.solveMoves = [];
    this.visualMoves = [];
    this.telemetry = [];
    this.reportedFacelets = null;
    this.discrepancy = false;
    this.needsSync = true;
    this.manualSyncOverride = false;
    this.lastSerial = null;
    this.lastTime = null;
    this.lastTimingQuality = null;
    this.cycle = 0;
    this.queuedEvents = [];
    this.emit();
  }

  snapshot() {
    return {
      phase: this.phase, scramble: this.scramble,
      cycle: this.cycle,
      scrambleMoves: [...this.scrambleMoves], solveMoves: [...this.solveMoves],
      scrambleTokens: scrambleTokens(this.scramble), scrambleProgress: this.scrambleProgress,
      undoMoves: requiredUndo(this.scrambleProgress),
      solveCounts: countMoves(this.solveMoves),
      displayMoves: [...this.visualMoves],
      lastTime: this.lastTime, lastTimingQuality: this.lastTimingQuality, startBrowserTime: this.startBrowserTime,
      reportedFacelets: this.reportedFacelets, discrepancy: this.discrepancy,
      needsSync: this.needsSync, generating: !this.target,
    };
  }

  emit() { this.onChange(this.snapshot()); }

  setPhase(phase, reason) {
    if (this.phase !== phase) debug('phase transition', { from: this.phase, to: phase, reason });
    this.phase = phase;
  }

  newScramble(scramble) {
    this.cycle += 1;
    this.scramble = scramble;
    this.target = this.solved.applyAlg(scramble);
    this.scrambleMoves = [];
    this.scrambleProgress = initialScrambleProgress();
    this.solveMoves = [];
    this.visualMoves = [];
    this.telemetry = [];
    this.startBrowserTime = null;
    this.setPhase('SCRAMBLING', 'new scramble');
    // The physical cube stays solved after a completed solve. Its state is never reset here.
    if (!this.needsSync && samePattern(this.pattern, this.target)) this.setPhase('READY', 'scramble already matched');
    this.emit();
    const queued = this.queuedEvents;
    this.queuedEvents = [];
    for (const event of queued) this.receive(event);
  }

  clearTarget() {
    this.target = null;
    this.emit();
  }

  sync(facelets = this.reportedFacelets, { confirmedSolved = false } = {}) {
    if (this.phase === 'SOLVING') { debug('sync rejected', 'solve in progress'); return false; }
    if (!confirmedSolved && !isReportedSolved(facelets)) { debug('sync rejected', 'facelets do not report solved'); return false; }
    const latestMove = this.queuedEvents.reduce((latest, event) =>
      Number.isInteger(event.serial) && !isOlderSerial(event.serial, latest) ? event.serial : latest, this.lastSerial);
    const staleReport = isOlderSerial(this.reportedSerial, latestMove);
    if (!confirmedSolved && staleReport) {
      debug('sync rejected', 'facelets report is older than the latest move');
      return false;
    }
    debug('synchronized', { confirmedSolved, facelets, serial: this.reportedSerial });
    this.cycle += 1;
    this.pattern = this.solved;
    this.reportedFacelets = facelets;
    this.discrepancy = false;
    this.needsSync = false;
    this.manualSyncOverride = confirmedSolved && (staleReport || !isReportedSolved(facelets));
    this.lastSerial = Number.isInteger(this.reportedSerial) && !staleReport ? this.reportedSerial : latestMove;
    this.scrambleMoves = [];
    this.scrambleProgress = initialScrambleProgress();
    this.solveMoves = [];
    this.visualMoves = [];
    this.telemetry = [];
    this.queuedEvents = [];
    this.pendingSync = false;
    this.setPhase('SCRAMBLING', 'synchronized');
    this.emit();
    return true;
  }

  disconnect() {
    this.needsSync = true;
    this.manualSyncOverride = false;
    this.pendingSync = false;
    this.lastSerial = null;
    this.reportedSerial = null;
    this.reportedFacelets = null;
    this.queuedEvents = [];
    this.setPhase('SCRAMBLING', 'disconnected');
    this.emit();
  }

  requestSync() {
    if (this.phase === 'SOLVING') return false;
    this.pendingSync = true;
    this.needsSync = true;
    this.setPhase('SCRAMBLING', 'checking synchronization');
    this.emit();
    return true;
  }

  receive(event) {
    if (event.type === 'FACELETS') {
      debug('received facelets', { serial: event.serial, solved: isReportedSolved(event.facelets), facelets: event.facelets });
      this.reportedFacelets = event.facelets;
      this.reportedSerial = event.serial;
      this.telemetry.push(rawEvent(event));
      const localSolved = samePattern(this.pattern, this.solved);
      if (!this.needsSync && !this.pendingSync && !this.manualSyncOverride && this.lastSerial != null && event.serial === this.lastSerial) {
        this.discrepancy = localSolved !== isReportedSolved(event.facelets);
        if (this.discrepancy) {
          debug('synchronization required', 'facelets disagree with reconstructed solved state');
          this.needsSync = true;
          this.setPhase('SCRAMBLING', 'state discrepancy');
        }
      } else if (this.manualSyncOverride) {
        debug('firmware facelets ignored after physical solved confirmation', { serial: event.serial, facelets: event.facelets });
      } else if (this.lastSerial != null && event.serial !== this.lastSerial) {
        debug('facelets serial differs from latest move; awaiting move stream', { reported: event.serial, latestMove: this.lastSerial });
      }
      const requested = this.pendingSync;
      const automatic = this.needsSync && this.scrambleMoves.length === 0 && this.solveMoves.length === 0;
      if ((requested || automatic) && isReportedSolved(event.facelets) && this.sync(event.facelets)) {
        this.telemetry.push(rawEvent(event));
        return { syncResult: 'synchronized' };
      }
      this.pendingSync = false;
      this.emit();
      return { syncResult: requested ? 'confirmation-required' : 'not-requested' };
    }
    if (event.type !== 'MOVE') { this.telemetry.push(rawEvent(event)); debug('received other event', event); return; }
    debug('received move', { move: event.move, serial: event.serial, phase: this.phase, needsSync: this.needsSync });
    // Capture host time once at event ingress, even if replayed later.
    event = { ...event, browserTimestamp: event.browserTimestamp ?? performance.now(), receivedAt: event.receivedAt ?? Date.now() };
    if (!this.target) {
      this.queuedEvents.push(event);
      debug('buffered move', 'waiting for next scramble');
      return;
    }
    this.telemetry.push(rawEvent(event));
    if (this.phase === 'FINISHED') { debug('discarded move', 'solve already finished'); return; }
    if (Number.isInteger(event.serial) && this.lastSerial != null) {
      const { modulus, difference } = serialDifference(event.serial, this.lastSerial);
      if (difference === 0) { debug('discarded move', 'duplicate serial'); return; }
      if (difference > modulus / 2) { debug('discarded move', 'stale serial'); return; }
      if (difference > 1) {
        debug('synchronization required', { reason: 'missing move serials', expected: (this.lastSerial + 1) % modulus, received: event.serial });
        this.needsSync = true;
        this.setPhase('SCRAMBLING', 'missing move serials');
      }
    }
    let next;
    try { next = advancePattern(this.pattern, event.move); }
    catch (error) { debug('discarded move', { reason: 'invalid move', move: event.move, error }); return; }
    if (Number.isInteger(event.serial)) this.lastSerial = event.serial;
    const move = {
      move: event.move,
      serial: event.serial ?? null,
      cubeTimestamp: validTime(event.cubeTimestamp) ? event.cubeTimestamp : null,
      localTimestamp: validTime(event.localTimestamp) ? event.localTimestamp : null,
      timestamp: validTime(event.timestamp) ? event.timestamp : null,
      browserTimestamp: event.browserTimestamp,
      date: new Date(event.receivedAt).toISOString(),
    };
    this.pattern = next;
    this.visualMoves.push(move);
    debug('applied move', { move: move.move, serial: move.serial, visualCount: this.visualMoves.length, needsSync: this.needsSync });
    if (this.phase === 'SCRAMBLING') {
      this.scrambleMoves.push(move);
      const tokens = scrambleTokens(this.scramble);
      const progress = this.scrambleProgress;
      let checkpoint = this.solved;
      for (const token of tokens.slice(0, progress.completed)) checkpoint = advancePattern(checkpoint, token);
      if (progress.partial) checkpoint = advancePattern(checkpoint, notationFor(tokens[progress.completed][0], progress.partial));
      this.scrambleProgress = advanceScrambleProgress(progress, tokens, move.move, next, checkpoint, this.target);
      if (!this.needsSync && samePattern(next, this.target)) this.setPhase('READY', 'scramble matched');
    } else {
      if (this.phase === 'READY') {
        this.setPhase('SOLVING', 'first solve move');
        this.startBrowserTime = move.browserTimestamp;
      }
      this.solveMoves.push(move);
      if (samePattern(next, this.solved) && this.solveMoves.length > 0) {
        this.setPhase('FINISHED', 'solved state reached');
        const timing = measureTiming(this.solveMoves);
        const counts = countMoves(this.solveMoves);
        this.lastTime = timing.durationMs;
        this.lastTimingQuality = timing.timingQuality;
        const solve = {
          id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
          scramble: this.scramble,
          durationMs: timing.durationMs,
          timingClock: timing.clock,
          timingQuality: timing.timingQuality,
          date: new Date().toISOString(),
          moves: [...this.solveMoves],
          moveCount: counts.htm,
          htmCount: counts.htm,
          qtmCount: counts.qtm,
          tps: timing.durationMs > 0 ? Number((counts.htm * 1000 / timing.durationMs).toFixed(2)) : 0,
          scrambleMoves: [...this.scrambleMoves],
          rawTelemetry: [...this.telemetry],
        };
        this.emit();
        this.onSolve(solve);
        return;
      }
    }
    this.emit();
  }
}
