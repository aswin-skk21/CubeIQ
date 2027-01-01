export function trimmedAverage(solves, count) {
  if (solves.length < count) return null;
  const times = solves.slice(0, count).map(solve => solve.durationMs);
  if (times.some(time => !Number.isFinite(time))) return null;
  times.sort((a, b) => a - b);
  return times.slice(1, -1).reduce((sum, time) => sum + time, 0) / (count - 2);
}

export function getStats(solves) {
  return {
    latest: solves[0]?.durationMs ?? null,
    best: solves.length ? Math.min(...solves.map(solve => solve.durationMs)) : null,
    ao5: trimmedAverage(solves, 5),
    ao12: trimmedAverage(solves, 12),
    total: solves.length,
    tps: solves[0]?.tps ?? null,
  };
}

export function formatTime(ms) {
  if (ms == null || !Number.isFinite(ms)) return '—';
  return (ms / 1000).toFixed(2);
}
