// SHIBUYA DRIFT — the timing tower: the whole field's gaps, styled as
// Shibuya billboard signage down the left edge. One row per car: position,
// name in the car's own colour, and the gap to the car ahead (+0.18 /
// +0.42 / +0.97 style). The leader's row reads LEADER. It updates from
// the race positions every frame, so a close field is visible at a glance.
export class TimingTower {
  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'hud-tower';
    document.getElementById('hud').appendChild(this.el);
    this._last = '';
  }

  /** Rebuild the tower rows from the race's ranked positions.
   *  `inTow` marks the player's row while they ride a slipstream. */
  update(order, inTow = false) {
    const rows = order
      .map((o) => {
        const css = `#${o.car.spec.trail.toString(16).padStart(6, '0')}`;
        const gap = o.pos === 1 ? 'LEADER' : `+${o.gap.toFixed(2)}`;
        const me = o.car.isPlayer ? ' me' : '';
        const tow = o.car.isPlayer && inTow ? ' · TOW' : '';
        return `<div class="tower-row${me}"><span class="tower-pos">P${o.pos}</span><span class="tower-dot" style="background:${css}"></span><span class="tower-name">${o.car.name}</span><span class="tower-gap">${gap}${tow}</span></div>`;
      })
      .join('');
    const html = `<div class="tower-head">SHIBUYA TOWER</div>${rows}`;
    if (html !== this._last) {
      this._last = html;
      this.el.innerHTML = html;
    }
  }

  show() {
    this.el.style.display = '';
  }

  hide() {
    this.el.style.display = 'none';
  }
}
