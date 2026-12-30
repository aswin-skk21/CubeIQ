import { connectGanCube } from 'gan-web-bluetooth';
import { updateCubeState, getCubeState, isSolved } from './cubeState';

let connection = null;
let moves = []
export async function connectCube(onMove) {
    connection = await connectGanCube(provideMacAddress);
    
    connection.events$.subscribe((event) => {
        if (event.type === "MOVE") {
        moves.push(event);
        console.log("Move:", event.move, "Count:", moves.length);
        onMove(event.move);
        }
        else if (event.type === "FACELETS") {
            updateCubeState(event);
            console.log("Facelets updated:", getCubeState());
            console.log("Is solved:", isSolved());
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