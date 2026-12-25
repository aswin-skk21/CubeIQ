import { connectCube } from './services/bluetooth';
import CubeViewer from './components/CubeViewer';
import { useState } from 'react';

function App() {
    const [moves, setMoves] = useState([]);

    function handleMove(move) {
    // TODO: Append the new move to React state
    
    }

    function handleConnect() {
        // TODO: Call connectCube and pass handleMove as a callback
    }

    return (
        <div>
            <h1>CubeIQ</h1>
            <button onClick={connectCube}>
                Connect Cube
            </button>

            <CubeViewer />
        </div>
    );
}

export default App;