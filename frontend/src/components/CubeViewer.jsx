import { useEffect, useRef } from 'react';
import { TwistyPlayer } from 'cubing/twisty';

export default function CubeViewer({moves}) {
    const containerRef = useRef(null);
    const playerRef = useRef(null);

    useEffect(() => {
        const player = new TwistyPlayer({
            puzzle: "3x3x3",
            visualization: "3D",
            controlPanel: "none",
            background: "none",
            hintFacelets: "none"
        });
        playerRef.current = player;
        const container = containerRef.current;
        container.appendChild(player);

        return () => {
            player.remove();
        };
    }, []);
    
    useEffect(() => {    
        console.log(moves);
        console.log(playerRef.current);         
        if (playerRef.current) {
            playerRef.current.alg = moves.join(" ");
            playerRef.current.timestamp = "end";
        }
    }, [moves]);

    return (
    <div>
        <h2>Cube Viewer Loaded</h2>
        <div
            ref={containerRef}
            style={{ width: "400px", height: "400px" }}
        />
    </div>
);
}