const KEY = 'cubeiq.solves.v1';
import { countMoves } from './moves.js';

export function normalizeSolve(solve) {
  if (!solve.moves.length || !solve.moves.every(item => typeof item.move === 'string')) return solve;
  const { htm, qtm } = countMoves(solve.moves);
  return { ...solve, moveCount: htm, htmCount: htm, qtmCount: qtm,
    tps: solve.durationMs > 0 ? Number((htm * 1000 / solve.durationMs).toFixed(2)) : 0 };
}

export function loadSolves(storage) {
  try {
    const source = storage ?? globalThis.localStorage;
    const value = JSON.parse(source.getItem(KEY) || '[]');
    const solves = Array.isArray(value) ? value.filter(solve =>
      solve && typeof solve.id === 'string' && Number.isFinite(solve.durationMs)
      && typeof solve.scramble === 'string' && typeof solve.date === 'string'
      && Array.isArray(solve.moves) && Number.isFinite(solve.tps)
    ).map(normalizeSolve) : [];
    if (JSON.stringify(solves) !== JSON.stringify(value)) {
      try { source.setItem(KEY, JSON.stringify(solves)); } catch { /* Still show migrated statistics. */ }
    }
    return solves;
  } catch {
    return [];
  }
}

export function saveSolves(solves, storage = globalThis.localStorage) {
  storage.setItem(KEY, JSON.stringify(solves));
}

export function exportSolves(solves) {
  return JSON.stringify({ format: 'cubeiq.solves.v1', exportedAt: new Date().toISOString(), solves }, null, 2);
}
