import { connectGanCube } from 'gan-web-bluetooth';

let connection = null;
let subscription = null;
let connecting = null;
let owner = 0;
const debug = (message, details) => console.debug('[Bluetooth]', message, details);

async function provideMacAddress(_device, isFallbackCall) {
  if (!isFallbackCall) return null;
  return window.prompt('Enter your cube MAC address (XX:XX:XX:XX:XX:XX)');
}

export async function connectCube(onEvent, onStatus) {
  if (connection) return connection;
  if (connecting) return connecting;
  const token = ++owner;
  onStatus('connecting');
  connecting = (async () => {
    try {
      const next = await connectGanCube(provideMacAddress);
      if (token !== owner) {
        await next.disconnect();
        return null;
      }
      connection = next;
      subscription = next.events$.subscribe({
        next(event) {
          debug('raw event', event);
          if (token !== owner) { debug('discarded event', 'stale connection'); return; }
          if (event.type === 'DISCONNECT') {
            debug('disconnected', event);
            subscription?.unsubscribe();
            subscription = null;
            connection = null;
            onStatus('disconnected');
          } else {
            debug('forwarding event to CubeSession', { type: event.type, serial: event.serial, move: event.move });
            onEvent(event);
          }
        },
        error(error) {
          if (token !== owner) return;
          console.error('[Bluetooth] event stream error', error);
          subscription?.unsubscribe();
          subscription = null;
          void connection?.disconnect().catch(() => {});
          connection = null;
          onStatus('error', error);
        },
      });
      onStatus('connected');
      debug('requesting initial facelets');
      await next.sendCubeCommand({ type: 'REQUEST_FACELETS' });
      return next;
    } catch (error) {
      console.error('[Bluetooth] connection failed', error);
      if (token === owner) {
        subscription?.unsubscribe();
        subscription = null;
        if (connection) await connection.disconnect().catch(() => {});
        connection = null;
        onStatus('error', error);
      }
      throw error;
    } finally {
      if (token === owner) connecting = null;
    }
  })();
  return connecting;
}

export async function requestFacelets() {
  if (!connection) throw new Error('Connect the cube first.');
  debug('requesting facelets');
  await connection.sendCubeCommand({ type: 'REQUEST_FACELETS' });
}

export async function disconnectCube() {
  ++owner;
  subscription?.unsubscribe();
  subscription = null;
  const old = connection;
  connection = null;
  connecting = null;
  if (old) await old.disconnect().catch(() => {});
}
