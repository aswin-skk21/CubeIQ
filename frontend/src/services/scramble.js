import { randomScrambleForEvent } from 'cubing/scramble';

export async function generateScramble() {
    const scramble = await randomScrambleForEvent("333");
    return scramble.toString();
}