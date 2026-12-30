import { connectCube, resetMoves } from './services/bluetooth';
import CubeViewer from './components/CubeViewer';
import { useEffect, useRef, useState } from 'react';
import { generateScramble } from './services/scramble';

function App() {
    const [moves, setMoves] = useState([]);
    const [scramble, setScramble] = useState("");
    const scrambleRequestId = useRef(0);

    useEffect(() => {
        let active = true;
        const requestId = ++scrambleRequestId.current;
        generateScramble().then(newScramble => {
            if (active && scrambleRequestId.current === requestId) setScramble(newScramble);
        });
        return () => { active = false; };
    }, []);

    function handleMove(move) {
        setMoves(prevMoves => [...prevMoves, move]);
    }

    function handleConnect() {
        connectCube(handleMove, handleScramble);
    }
    
    function handleSync() {
        setMoves([]);
        resetMoves();
    }

    async function handleScramble() {
        const requestId = ++scrambleRequestId.current;
        setScramble("");
        const newScramble = await generateScramble();
        if (scrambleRequestId.current === requestId) setScramble(newScramble);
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
            <h2>Scramble</h2>
            <p aria-live="polite">{scramble || "Generating scramble..."}</p>
            <p>Move count: {moves.length}</p>
            <p>{moves.join(" ")}</p>
        </div>
    );
}

export default App;

