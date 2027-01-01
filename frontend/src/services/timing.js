// Each move is reported at completion, so these are elapsed intervals between
// move reports, not an independently measured hand-start-to-finish duration.
const MAX_DURATION_MS = 60 * 60 * 1000;

export function validDuration(value) {
  return Number.isFinite(value) && value > 0 && value <= MAX_DURATION_MS;
}

export function measureTiming(moves) {
  if (moves.length >= 2) {
    for (const [clock, timingQuality] of [
      ['cubeTimestamp', 'device'],
      ['localTimestamp', 'host-estimate'],
      ['browserTimestamp', 'browser-estimate'],
    ]) {
      const times = moves.map(move => move[clock]);
      if (!times.every((time, i) => Number.isFinite(time) && time >= 0 && (i === 0 || time > times[i - 1]))) continue;
      const durationMs = times.at(-1) - times[0];
      if (validDuration(durationMs)) return { durationMs, clock, timingQuality };
    }
  }
  return { durationMs: null, clock: null, timingQuality: 'invalid' };
}

// Positive legacy records stay usable unless their stored clock identifies
// a browser-only estimate. New estimates are retained but not ranked.
export function isTimingEligible(solve) {
  return validDuration(solve.durationMs)
    && (solve.timingQuality === 'device'
      || (solve.timingQuality == null && !['browserTimestamp', 'localTimestamp'].includes(solve.timingClock)));
}
