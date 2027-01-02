import { samePattern } from './cubeState.js';

export function isCrossSolved(pattern) {
    const { pieces, orientation } = pattern.patternData.EDGES;

    const whiteEdges = [0, 1, 2, 3];

    return whiteEdges.every(i =>
        pieces[i] === i && orientation[i] === 0
    );
}

const F2L_PAIRS = [
    { corner: 0, edge: 8 },
    { corner: 1, edge: 10 },
    { corner: 2, edge: 11 },
    { corner: 3, edge: 9 }
];

export function countSolvedPairs(pattern) {
    const { EDGES, CORNERS } = pattern.patternData;

    return F2L_PAIRS.filter(({ corner, edge }) =>
        CORNERS.pieces[corner] === corner &&
        CORNERS.orientation[corner] === 0 &&
        EDGES.pieces[edge] === edge &&
        EDGES.orientation[edge] === 0
    ).length;
}

export function isF2LSolved(pattern) {
    return isCrossSolved(pattern) &&
           countSolvedPairs(pattern) === 4;
}

export function isOLLSolved(pattern) {
    if (!isF2LSolved(pattern)) {
        return false;
    }

    const { EDGES, CORNERS } = pattern.patternData;
    const lastLayer = [4, 5, 6, 7];

    return lastLayer.every(i =>
        EDGES.orientation[i] === 0 &&
        CORNERS.orientation[i] === 0
    );
}

export function isPLLSolved(pattern, solved) {
    return samePattern(pattern, solved);
}