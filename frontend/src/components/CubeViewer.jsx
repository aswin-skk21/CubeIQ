import { useEffect, useRef } from 'react';
import { TwistyPlayer } from 'cubing/twisty';
import { AnimationQueue } from '../services/animationQueue';

export default function CubeViewer({ moves, cycle }) {
  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const queueRef = useRef(null);
  const renderedRef = useRef({ cycle: null, moves: [] });

  useEffect(() => {
    const player = new TwistyPlayer({
      puzzle: '3x3x3', visualization: '3D', controlPanel: 'none',
      background: 'none', hintFacelets: 'none',
    });
    playerRef.current = player;
    queueRef.current = new AnimationQueue(player);
    renderedRef.current = { cycle: null, moves: [] };
    containerRef.current.appendChild(player);
    return () => { queueRef.current.dispose(); queueRef.current = null; playerRef.current = null; player.remove(); };
  }, []);

  useEffect(() => {
    const queue = queueRef.current;
    if (!queue) return;
    const previous = renderedRef.current;
    const samePrefix = previous.cycle === cycle && previous.moves.length <= moves.length
      && previous.moves.every((item, index) => item === moves[index]);
    if (!samePrefix) queue.reset();
    queue.add(moves.slice(samePrefix ? previous.moves.length : 0).map(item => item.move));
    renderedRef.current = { cycle, moves };
  }, [moves, cycle]);

  return <div className="cube-viewer" ref={containerRef} aria-label="Live 3D cube" />;
}
