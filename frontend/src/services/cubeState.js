let facelets = null;

export function updateCubeState(event) {
    if (event.type === "FACELETS") {
        facelets = event.facelets;
    }
}

export function getCubeState() {
    return facelets;
}

export function isSolved() {
    // TODO: Compare facelets against the solved state
    if (facelets === null) {
        return false;
    }
    const solvedState = "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB";
    return facelets === solvedState;
}