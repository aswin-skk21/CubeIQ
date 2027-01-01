import { randomScrambleForEvent } from 'cubing/scramble';
import { cube3x3x3 } from 'cubing/puzzles';

export async function generateScramble() {
  return (await randomScrambleForEvent('333')).toString();
}

export async function getPuzzle() {
  return cube3x3x3.kpuzzle();
}

export async function getScrambleState(scramble) {
  const puzzle = await getPuzzle();
  return puzzle.defaultPattern().applyAlg(scramble);
}
