import { useEffect, useRef, useState } from 'react';
import CubeViewer from './components/CubeViewer';
import { connectCube, disconnectCube, requestFacelets } from './services/bluetooth';
import { loadSolves, saveSolves, exportSolves } from './services/history';
import { generateScramble, getPuzzle } from './services/scramble';
import { CubeSession } from './services/session';
import { isTimingEligible } from './services/timing';
import { formatTime, getStats } from './services/stats';
import './App.css';

function App() {
  const sessionRef = useRef(null);
  const scrambleId = useRef(0);
  const [view, setView] = useState(null);
  const [solves, setSolves] = useState(loadSolves);
  const solvesRef = useRef(solves);
  const [connection, setConnection] = useState('disconnected');
  const [message, setMessage] = useState('Connect and solve the cube, then synchronize.');
  const [confirmSync, setConfirmSync] = useState(false);
  const [clockNow, setClockNow] = useState(0);
  const stats = getStats(solves);

  useEffect(() => {
    let active = true;
    async function nextScramble(session) {
      const id = ++scrambleId.current;
      session.clearTarget();
      try {
        const scramble = await generateScramble();
        if (active && id === scrambleId.current) session.newScramble(scramble);
      } catch {
        if (active) setMessage('Could not generate a scramble. Refresh the page to try again.');
      }
    }
    getPuzzle().then(puzzle => {
      if (!active) return;
      const session = new CubeSession(puzzle, setView, solve => {
        const updated = [solve, ...solvesRef.current];
        solvesRef.current = updated;
        try { saveSolves(updated); } catch { setMessage('Storage is full. Export your solves now.'); }
        setSolves(updated);
        if (!isTimingEligible(solve)) setMessage('Solve saved, but timing is unverified; excluded from ranked statistics.');
        nextScramble(session);
      });
      sessionRef.current = session;
      nextScramble(session);
    }).catch(() => setMessage('Cube model could not load. Refresh the page.'));
    return () => {
      active = false;
      sessionRef.current = null;
      void disconnectCube();
    };
  }, []);

  useEffect(() => {
    if (view?.phase !== 'SOLVING') return;
    const timer = setInterval(() => setClockNow(performance.now()), 20);
    return () => clearInterval(timer);
  }, [view?.phase]);

  async function handleConnect() {
    setMessage('');
    setConfirmSync(false);
    try {
      await connectCube(event => {
        const session = sessionRef.current;
        const wasPending = session?.pendingSync;
        const result = session?.receive(event);
        if (event.type === 'FACELETS' && wasPending) {
          if (result?.syncResult !== 'synchronized') {
            setConfirmSync(true);
            setMessage('The cube did not provide a current solved state. If your physical cube is solved, confirm below to synchronize.');
          } else {
            setConfirmSync(false);
            setMessage('Synchronized with the solved cube.');
          }
        }
      }, (status, error) => {
        setConnection(status);
        if (status === 'disconnected' || status === 'error') {
          sessionRef.current?.disconnect();
          setConfirmSync(false);
        }
        if (error) setMessage(error.message || 'Bluetooth connection failed.');
      });
    } catch (error) {
      setMessage(error.message || 'Bluetooth connection failed.');
    }
  }

  async function handleSync() {
    if (connection !== 'connected') { setMessage('Connect the cube first.'); return; }
    try {
      if (!sessionRef.current?.requestSync()) { setMessage('Finish the solve before synchronizing.'); return; }
      setConfirmSync(false);
      setMessage('Checking the cube’s reported state…');
      await requestFacelets();
    } catch (error) { if (sessionRef.current) sessionRef.current.pendingSync = false; setMessage(error.message || 'Synchronization failed.'); }
  }

  function handleConfirmSync() {
    if (connection !== 'connected') return;
    if (sessionRef.current?.sync(undefined, { confirmedSolved: true })) {
      setConfirmSync(false);
      setMessage('Synchronized with your confirmed solved cube.');
    } else setMessage('Finish the solve before synchronizing.');
  }

  function handleDelete(id) {
    const updated = solvesRef.current.filter(solve => solve.id !== id);
    solvesRef.current = updated;
    try { saveSolves(updated); } catch { setMessage('Could not update saved history.'); }
    setSolves(updated);
  }

  function handleExport() {
    const blob = new Blob([exportSolves(solves)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cubeiq-solves.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const liveTime = view?.phase === 'SOLVING'
    ? Math.max(0, clockNow - view.startBrowserTime) : (view?.lastTimingQuality ? view.lastTime : 0);
  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark">▦</span><div><strong>CubeIQ</strong><small>SMART CUBE TIMER</small></div></div>
        <div className="connection"><span className={`dot ${connection}`} />{connection}</div>
      </header>
      <main>
        <div className="intro"><div><span className="eyebrow">YOUR SESSION</span><h1>Find your flow.</h1><p>Scramble, solve, repeat. Every turn counts.</p></div><div className="actions"><button onClick={handleConnect} disabled={connection === 'connecting' || connection === 'connected'}>{connection === 'connected' ? 'Cube connected' : 'Connect cube'}</button><button className="secondary" onClick={handleSync} disabled={connection !== 'connected'}>Synchronize</button></div></div>
        {message && <div className="notice" role="status">{message}{confirmSync && <button className="secondary" onClick={handleConfirmSync}>My physical cube is solved — synchronize</button>}</div>}
        <section className="main-grid">
          <div className="timer-card">
            <div className="card-head"><span>LIVE TIMER</span><span className="phase">{view?.phase ?? 'LOADING'}</span></div>
            <div className="timer-center"><div className="timer-value" aria-label="Timer">{formatTime(liveTime)}</div><p>{view?.phase === 'READY' ? 'Scramble matched. Turn to start.' : view?.phase === 'SOLVING' ? 'Solve in progress' : view?.phase === 'FINISHED' ? 'Solve complete' : 'Follow the scramble below'}</p></div>
            <div className="timer-footer"><span>Moves <b>{view?.solveCounts.htm ?? 0} HTM</b> <small>({view?.solveCounts.qtm ?? 0} QTM)</small></span><span>{view?.needsSync ? 'SYNC REQUIRED' : view?.discrepancy ? 'STATE MISMATCH' : 'STATE TRACKED'}</span></div>
          </div>
          <div className="cube-card"><div className="card-head"><span>LIVE CUBE</span><span>3 × 3 × 3</span></div><CubeViewer moves={view?.displayMoves ?? []} cycle={view?.cycle ?? 0} /><div className="cube-caption">3D: reconstructed moves · Cube report: {view?.reportedFacelets ? view.reportedFacelets === 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB' ? 'solved' : 'unsolved' : 'waiting'}</div></div>
        </section>
        <section className="scramble-card"><div className="card-head"><span>SCRAMBLE</span><span>{view?.scrambleProgress.completed ?? 0} / {view?.scrambleTokens.length ?? 0} moves completed</span></div><div className="scramble-text" aria-live="polite">{view?.scrambleTokens.length ? view.scrambleTokens.map((token, index) => <span key={index} className={`scramble-token ${index < view.scrambleProgress.completed ? 'completed' : index === view.scrambleProgress.completed ? 'next' : ''} ${index === view.scrambleProgress.completed && view.scrambleProgress.partial ? 'partial' : ''}`} aria-label={`${token}${index < view.scrambleProgress.completed ? ' completed' : index === view.scrambleProgress.completed ? ' next' : ''}`}>{token}</span>) : 'Generating scramble…'}</div><div className="scramble-progress" role="progressbar" aria-valuenow={view?.scrambleProgress.completed ?? 0} aria-valuemin={0} aria-valuemax={view?.scrambleTokens.length || 1} aria-label="Scramble progress"><div style={{ width: `${view?.scrambleTokens.length ? 100 * view.scrambleProgress.completed / view.scrambleTokens.length : 0}%` }} /></div>{view?.scrambleProgress.partial !== 0 && <p>Half of the next double turn completed.</p>}{view?.undoMoves.length > 0 && <div className="scramble-error" role="alert">Incorrect move <b>{view.scrambleProgress.error ?? view.scrambleProgress.corrections.at(-1)}</b>. Undo: <strong>{view.undoMoves.join(' ')}</strong></div>}<p>Match this state on your physical cube to arm the timer.</p></section>
        {view?.discrepancy && <div className="notice warning" role="alert">The cube reported a state that conflicts with the locally reconstructed solved state. Solve the physical cube and synchronize.</div>}
        <section className="stats-grid" aria-label="Statistics">
          {[['LATEST', stats.latest, 's'], ['PERSONAL BEST', stats.best, 's'], ['AVERAGE OF 5', stats.ao5, 's'], ['AVERAGE OF 12', stats.ao12, 's'], ['TOTAL SOLVES', stats.total, ''], ['LATEST TPS', stats.tps == null ? null : stats.tps.toFixed(2), '']].map(([label, value, unit]) => <div className="stat-card" key={label}><span>{label}</span><strong>{typeof value === 'number' && label !== 'TOTAL SOLVES' && label !== 'LATEST TPS' ? formatTime(value) : value ?? '—'}<small>{value != null && unit}</small></strong></div>)}
        </section>
        <section className="history-card"><div className="history-head"><div><span className="eyebrow">THE RECORD</span><h2>Solve history</h2></div><button className="secondary" onClick={handleExport} disabled={!solves.length}>Export JSON</button></div>{!solves.length ? <p className="empty">Your completed solves will appear here.</p> : <div className="history-list">{solves.map((solve, index) => <div className="history-row" key={solve.id}><span className="history-index">#{solves.length - index}</span><strong>{formatTime(solve.durationMs)}<small>{solve.durationMs != null ? 's' : ''}</small></strong><span className="history-date">{new Date(solve.date).toLocaleString()}</span><span className="history-moves">{solve.moveCount} HTM · {solve.qtmCount ?? '—'} QTM · {isTimingEligible(solve) ? solve.tps.toFixed(2) : '—'} TPS{!isTimingEligible(solve) && ' · Unranked timing'}</span><button className="delete" onClick={() => handleDelete(solve.id)} aria-label={`Delete solve ${solve.id}`}>Delete</button></div>)}</div>}</section>
      </main>
    </div>
  );
}

export default App;
