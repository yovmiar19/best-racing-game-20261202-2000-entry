// SHIBUYA DRIFT — keyboard and mouse state, one object the game reads.
// Arrows/WASD drive, Space is the handbrake, Shift spends the drift charge
// as boost, R resets to the track, Esc pauses. Mouse lives in the menus.
export class Input {
  constructor() {
    this.keys = new Set();
    this.steer = 0; // -1 (left) .. 1 (right)
    this.throttle = 0;
    this.brake = false;
    this.handbrake = false;
    this.boostPressed = false; // edge-triggered: true only on the keydown frame
    this.resetPressed = false;
    this.pausePressed = false;
    this.anyKey = false;
    this._boostQueued = false;
    this._resetQueued = false;
    this._pauseQueued = false;
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    window.addEventListener('blur', () => this.keys.clear());
  }

  onKey(e, down) {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    if (down && !this.keys.has(k)) {
      this.anyKey = true;
      if (k === 'shift') this._boostQueued = true;
      if (k === 'r') this._resetQueued = true;
      if (k === 'escape') this._pauseQueued = true;
    }
    if (down) this.keys.add(k);
    else this.keys.delete(k);
    this.recompute();
  }

  recompute() {
    const k = this.keys;
    const left = k.has('arrowleft') || k.has('a');
    const right = k.has('arrowright') || k.has('d');
    this.steer = (right ? 1 : 0) - (left ? 1 : 0);
    this.throttle = k.has('arrowup') || k.has('w') ? 1 : 0;
    this.brake = k.has('arrowdown') || k.has('s');
    this.handbrake = k.has(' ');
  }

  /** Call once per frame: move queued edge presses into the public flags. */
  poll() {
    this.boostPressed = this._boostQueued;
    this.resetPressed = this._resetQueued;
    this.pausePressed = this._pauseQueued;
    this._boostQueued = false;
    this._resetQueued = false;
    this._pauseQueued = false;
  }

  /** The driving input the physics step reads. */
  driveInput() {
    return {
      steer: this.steer,
      throttle: this.throttle,
      brake: this.brake,
      handbrake: this.handbrake,
      boost: this.boostPressed,
    };
  }
}
