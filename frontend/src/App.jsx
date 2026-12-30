import { connectCube, resetMoves } from './services/bluetooth';
import CubeViewer from './components/CubeViewer';
import { useState } from 'react';

function App() {
    const [moves, setMoves] = useState([]);

    function handleMove(move) {
        setMoves(prevMoves => [...prevMoves, move]);
    }

    function handleConnect() {
        connectCube(handleMove)
    }
    
    function handleSync() {
        setMoves([]);
        resetMoves();
    }

    return (
        <div>
            <h1>CubeIQ</h1>
            <button onClick={handleConnect}>
                Connect Cube
            </button>
            <button onClick={handleSync}>
                Sync Cube
            </button>

            <CubeViewer moves={moves} />
            <p>Move count: {moves.length}</p>
            <p>{moves.join(" ")}</p>
        </div>
    );
}

export default App;

