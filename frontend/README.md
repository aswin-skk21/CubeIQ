# CubeIQ smart cube timer

React, JavaScript, Vite, `gan-web-bluetooth`, and `cubing.js`. Run `npm install`, then `npm run dev` in a browser with Web Bluetooth support. Use a secure origin (localhost works).

## Session flow

1. Connect a GAN cube. If the library cannot read its MAC address, the existing prompt asks for it.
2. Solve the physical cube and select **Synchronize**. A solved `FACELETS` response establishes the local baseline. A solved response on initial connection also synchronizes automatically.
3. Follow the generated scramble. The timer arms only when incremental cube state matches the target state.
4. The next move starts the timer. The move that restores the solved state finishes it. A new scramble is generated automatically; the previous time stays on screen until the next solve starts.

`src/services/session.js` owns the phase transitions and processes Bluetooth events synchronously in order. It stores scramble and solve moves separately, deduplicates serials, buffers moves while a new scramble is generated, and requires synchronization after a serial gap or disconnect. `src/services/bluetooth.js` owns one connection and subscription. `src/services/history.js` stores solves in localStorage and exports JSON. `src/services/stats.js` computes statistics. React renders snapshots and the live clock. The 3D viewer appends accepted moves and resets when a new cycle or manual synchronization begins.

The 3D cube represents locally reconstructed moves. The cube report is a separate `FACELETS` signal. A contradiction between their solved statuses raises a state warning; it does not establish full sticker-by-sticker equality for unsolved positions. Timing uses cube timestamps when both endpoints are reliable, then per-move host telemetry timestamps, then browser timestamps. Each saved move retains all supplied timestamps and each solve retains the raw Bluetooth events received during that cycle.

## Checks

Run `npm test`, `npm run lint`, and `npm run build`. Automated tests simulate moves and telemetry, not physical hardware. Hardware timing and connectivity should be verified with your GAN i Carry 4.
