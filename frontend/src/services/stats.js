import { isTimingEligible } from './timing.js';

export function trimmedAverage(solves, count) {
  solves = solves.filter(isTimingEligible);
  if (solves.length < count) return null;
  const times = solves.slice(0, count).map(solve => solve.durationMs);
  if (times.some(time => !Number.isFinite(time))) return null;
  times.sort((a, b) => a - b);
  return times.slice(1, -1).reduce((sum, time) => sum + time, 0) / (count - 2);
}

export function getStats(solves) {
  const ranked = solves.filter(isTimingEligible);
  return {
    latest: ranked[0]?.durationMs ?? null,
    best: ranked.length ? Math.min(...ranked.map(solve => solve.durationMs)) : null,
    ao5: trimmedAverage(solves, 5),
    ao12: trimmedAverage(solves, 12),
    total: solves.length,
    tps: ranked[0]?.tps ?? null,
  };
}

export function formatTime(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  return (ms / 1000).toFixed(2);
}
