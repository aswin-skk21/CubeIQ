// TwistyPlayer's incremental API animates one catch-up move at a time.
export class AnimationQueue {
  constructor(player, { durationMs = 500, schedule = setTimeout, cancel = clearTimeout } = {}) {
    this.player = player;
    this.durationMs = durationMs;
    this.schedule = schedule;
    this.cancel = cancel;
    this.pending = [];
    this.timer = null;
    this.dueAt = null;
  }

  add(moves) {
    this.pending.push(...moves);
    if (this.timer !== null && this.pending.length) {
      const speed = Math.min(8, this.pending.length + 1);
      this.player.tempoScale = speed;
      const proposedDue = Date.now() + this.durationMs / speed + 20;
      if (proposedDue < this.dueAt) {
        this.cancel(this.timer);
        this.scheduleNext(proposedDue - Date.now());
      }
    }
    this.drain();
  }

  drain() {
    if (this.timer !== null || !this.pending.length) return;
    const speed = Math.min(8, Math.max(1, this.pending.length));
    const move = this.pending.shift();
    this.player.tempoScale = speed;
    this.player.experimentalAddMove(move);
    this.scheduleNext(this.durationMs / speed + 20);
  }

  scheduleNext(delay) {
    this.dueAt = Date.now() + delay;
    this.timer = this.schedule(() => {
      this.timer = null;
      this.dueAt = null;
      this.drain();
    }, delay);
  }

  reset() {
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null;
    this.dueAt = null;
    this.pending = [];
    this.player.alg = '';
    this.player.timestamp = 'end';
  }

  dispose() {
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null;
    this.dueAt = null;
    this.pending = [];
  }
}
