let facelets = null;

export function updateCubeState(event) {
    if (event.type === "FACELETS") {
        facelets = event.facelets;
    }
}

export function getCubeState() {
    return facelets;
}