import { connectGanCube } from 'gan-web-bluetooth';
import { updateCubeState, getCubeState, isSolved } from './cubeState';

let connection = null;
let moves = []
export async function connectCube(onMove, onSolved) {
    connection = await connectGanCube(provideMacAddress);
    let wasSolved = null;
    
    connection.events$.subscribe((event) => {
        if (event.type === "MOVE") {
        moves.push(event);
        console.log("Move:", event.move, "Count:", moves.length);
        onMove(event.move);
        }
        else if (event.type === "FACELETS") {
            updateCubeState(event);
            console.log("Facelets updated:", getCubeState());
            const solved = isSolved();
            console.log("Is solved:", solved);
            if (wasSolved === false && solved) {
                onSolved();
            }
            wasSolved = solved;
        }
    });

    await connection.sendCubeCommand({ type: "REQUEST_FACELETS" });

} 

async function provideMacAddress(device, isFallbackCall) {
    console.log(`Device name: ${device.name}`);

    if (isFallbackCall) {
        const address = prompt("Enter your MAC Address");
        console.log(`MAC Address: ${address}`);
        return address;
    }
    else {
        return null;
    }
}

export function resetMoves() {
    moves = [];
}
