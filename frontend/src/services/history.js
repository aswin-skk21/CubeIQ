import { countMoves, parseMove } from './moves.js';
import { validDuration } from './timing.js';

const KEY = 'cubeiq.solves.v1';
const QUARANTINE_KEY = 'cubeiq.solves.quarantine.v1';

export function normalizeSolve(solve) {
  if (!solve || typeof solve.id !== 'string' || typeof solve.scramble !== 'string'
    || typeof solve.date !== 'string' || !Array.isArray(solve.moves) || !solve.moves.length
    || !solve.moves.every(item => item && typeof item.move === 'string' && parseMove(item.move))) {
    throw new Error('Invalid solve record');
  }
  const { htm, qtm } = countMoves(solve.moves);
  const durationMs = validDuration(solve.durationMs) ? solve.durationMs : null;
  const timingQuality = durationMs === null ? 'invalid' : solve.timingQuality;
  return { ...solve, durationMs, ...(timingQuality ? { timingQuality } : {}),
    moveCount: htm, htmCount: htm, qtmCount: qtm,
    tps: durationMs !== null ? Number((htm * 1000 / durationMs).toFixed(2)) : 0 };
}

function inspectHistory(raw) {
  const solves = [];
  const corrupt = [];
  if (raw == null) return { solves, corrupt };
  let value;
  try { value = JSON.parse(raw); }
  catch { return { solves, corrupt: [{ originalText: raw }] }; }
  if (!Array.isArray(value)) return { solves, corrupt: [{ originalText: raw }] };
  for (const record of value) {
    try { solves.push(normalizeSolve(record)); }
    catch { corrupt.push(record); }
  }
  return { solves, corrupt };
}

function quarantine(storage, corrupt) {
  if (!corrupt.length) return;
  const existing = JSON.parse(storage.getItem(QUARANTINE_KEY) || '[]');
  if (!Array.isArray(existing)) throw new Error('Invalid history backup');
  // Deduplicate in case the original history still exists after a failed write.
  const entries = new Map([...existing, ...corrupt].map(record => [JSON.stringify(record), record]));
  storage.setItem(QUARANTINE_KEY, JSON.stringify([...entries.values()]));
}

export function loadSolves(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(KEY);
    const { solves } = inspectHistory(raw);
    if (raw != null && JSON.stringify(solves) !== raw) {
      try { saveSolves(solves, storage); }
      catch { /* Display recovered records without overwriting unsafe storage. */ }
    }
    return solves;
  } catch {
    return [];
  }
}

export function saveSolves(solves, storage = globalThis.localStorage) {
  // Preserve malformed data before any overwrite, including later user saves.
  quarantine(storage, inspectHistory(storage.getItem(KEY)).corrupt);
  storage.setItem(KEY, JSON.stringify(solves));
}

export function exportSolves(solves) {
  return JSON.stringify({ format: 'cubeiq.solves.v1', exportedAt: new Date().toISOString(), solves }, null, 2);
}
