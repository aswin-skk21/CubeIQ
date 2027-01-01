export const DOUBLE_TURN_WINDOW_MS = 350;

export function parseMove(notation) {
  const match = /^([URFDLB])(2|')?$/.exec(notation);
  if (!match) return null;
  return { face: match[1], amount: match[2] === '2' ? 2 : match[2] === "'" ? -1 : 1 };
}

export function notationFor(face, amount) {
  const normalized = ((amount % 4) + 4) % 4;
  return normalized === 0 ? '' : `${face}${normalized === 2 ? '2' : normalized === 3 ? "'" : ''}`;
}

export function inverseMove(notation) {
  const parsed = parseMove(notation);
  return parsed ? notationFor(parsed.face, -parsed.amount) : null;
}

function elapsed(previous, current) {
  for (const field of ['cubeTimestamp', 'localTimestamp', 'browserTimestamp']) {
    const a = previous[field];
    const b = current[field];
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) return b - a;
  }
  return Infinity;
}

export function countMoves(events) {
  let htm = 0;
  let qtm = 0;
  let pending = null;
  for (const event of events) {
    const parsed = parseMove(typeof event === 'string' ? event : event.move);
    if (!parsed) { pending = null; continue; }
    qtm += Math.abs(parsed.amount);
    if (parsed.amount === 2) { htm++; pending = null; continue; }
    if (pending && pending.face === parsed.face && pending.amount === parsed.amount
      && elapsed(pending.event, event) <= DOUBLE_TURN_WINDOW_MS) {
      pending = null;
    } else {
      htm++;
      pending = { ...parsed, event };
    }
  }
  return { htm, qtm };
}
