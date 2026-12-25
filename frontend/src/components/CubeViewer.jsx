import { useEffect, useRef } from 'react';
import { TwistyPlayer } from 'cubing/twisty';

export default function CubeViewer() {
    const containerRef = useRef(null);

    useEffect(() => {
        const player = new TwistyPlayer({
            puzzle: "3x3x3",
            visualization: "3D",
            controlPanel: "none",
            background: "none",
            hintFacelets: "none"
        });

        const container = containerRef.current;
        container.appendChild(player);

        return () => {
            player.remove();
        };
    }, []);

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