export const SOLVED_FACELETS = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

export function isReportedSolved(facelets) {
  return facelets === SOLVED_FACELETS;
}

export function advancePattern(pattern, move) {
  return pattern.applyMove(move);
}

export function samePattern(a, b) {
  return Boolean(a && b && a.isIdentical(b));
}
