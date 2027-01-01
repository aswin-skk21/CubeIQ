import { inverseMove, notationFor, parseMove } from './moves.js';

export function scrambleTokens(scramble) {
  return scramble.trim().split(/\s+/).filter(Boolean);
}

export function initialScrambleProgress() {
  return { completed: 0, partial: 0, corrections: [], error: null };
}

export function advanceScrambleProgress(progress, tokens, move, pattern, checkpoint, target) {
  if (pattern.isIdentical(target)) return { ...initialScrambleProgress(), completed: tokens.length };
  const parsed = parseMove(move);
  if (!parsed) return progress;
  const next = { ...progress, corrections: [...progress.corrections], error: null };
  if (next.corrections.length) {
    const top = parseMove(next.corrections.at(-1));
    if (top.face === parsed.face && ((top.amount + parsed.amount) % 4 + 4) % 4 === 0) {
      next.corrections.pop();
    } else if (top.face === parsed.face && Math.abs(top.amount) === 2 && Math.abs(parsed.amount) === 1) {
      next.corrections[next.corrections.length - 1] = notationFor(top.face, top.amount + parsed.amount);
    } else {
      next.corrections.push(move);
      next.error = move;
    }
    if (pattern.isIdentical(checkpoint)) next.corrections = [];
    return next;
  }
  const expected = parseMove(tokens[next.completed]);
  if (!expected) return next;
  if (parsed.face === expected.face && (expected.amount === 2 || parsed.amount === expected.amount)) {
    if (expected.amount === 2 && Math.abs(parsed.amount) === 1) {
      if (!next.partial) next.partial = parsed.amount;
      else if (next.partial === parsed.amount) { next.completed++; next.partial = 0; }
      else next.partial = 0;
    } else if (!next.partial) {
      next.completed++;
    } else {
      next.corrections.push(move);
      next.error = move;
    }
  } else {
    next.corrections.push(move);
    next.error = move;
  }
  if (pattern.isIdentical(checkpoint)) next.corrections = [];
  return next;
}

export function requiredUndo(progress) {
  return progress.corrections.toReversed().map(inverseMove);
}
