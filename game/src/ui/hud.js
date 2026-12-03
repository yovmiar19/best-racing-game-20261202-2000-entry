// SHIBUYA DRIFT — the HUD: big type on dark rounded panels, nothing over
// the road centre. Top-left position, top-right laps, bottom-right tachometer
// with the drift-charge bar curved around the dial, top-centre gap, and the
// countdown / banner layer in the middle.
import { CONFIG, topSpeedKmh } from '../config.js';
import { formatTime } from '../track/checkpoints.js';

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.root.innerHTML = `
      <div id="hud-pos" class="panel"><span class="hud-label">POS</span><span id="hud-pos-n">4</span><span class="hud-of">/4</span></div>
      <div id="hud-lap" class="panel"><span class="hud-label">LAP</span><span id="hud-lap-n">1/3</span><span id="hud-lap-times"><span id="hud-cur">0:00.00</span><span id="hud-best">BEST --:--.--</span></span></div>
      <div id="hud-gap" class="panel"><span id="hud-gap-txt">+0.0s</span></div>
      <div id="hud-section" class="panel"><span id="hud-section-txt">Neon Canyon</span></div>
      <div id="hud-tach" class="panel">
        <svg viewBox="0 0 200 200" width="190" height="190">
          <circle cx="100" cy="100" r="86" class="tach-track"/>
          <circle id="tach-charge" cx="100" cy="100" r="86" class="tach-charge"/>
          <circle cx="100" cy="100" r="70" class="tach-inner"/>
        </svg>
        <div id="hud-speed">0</div>
        <div id="hud-unit">km/h</div>
        <div id="hud-charge-label">DRIFT CHARGE</div>
        <div id="hud-boost">SPARK BOOST</div>
      </div>
      <div id="hud-count">
        <div id="hud-lights"><span></span><span></span><span></span><span></span><span></span></div>
        <div id="hud-count-n"></div>
      </div>
      <div id="hud-grid-cards"></div>
      <div id="hud-banner"></div>
      <div id="hud-toast"></div>
    `;
    this.posN = document.getElementById('hud-pos-n');
    this.lapN = document.getElementById('hud-lap-n');
    this.cur = document.getElementById('hud-cur');
    this.best = document.getElementById('hud-best');
    this.gapTxt = document.getElementById('hud-gap-txt');
    this.sectionTxt = document.getElementById('hud-section-txt');
    this.speedEl = document.getElementById('hud-speed');
    this.chargeEl = document.getElementById('tach-charge');
    this.boostEl = document.getElementById('hud-boost');
    this.lights = [...document.querySelectorAll('#hud-lights span')];
    this.countN = document.getElementById('hud-count-n');
    this.banner = document.getElementById('hud-banner');
    this.toast = document.getElementById('hud-toast');
    this.chargeCirc = 2 * Math.PI * 86;
    this.chargeEl.style.strokeDasharray = `${this.chargeCirc}`;
    this._bannerTimer = 0;
  }

  /** Full per-frame update from the live race state. */
  update(state) {
    this.posN.textContent = state.pos;
    this.lapN.textContent = `${Math.min(state.lap, CONFIG.laps)}/${CONFIG.laps}`;
    this.cur.textContent = formatTime(state.raceTime);
    this.best.textContent = `BEST ${formatTime(state.bestLap)}`;
    this.gapTxt.textContent = state.pos === 1 ? 'LEADER' : `+${state.gap.toFixed(1)}s`;
    if (state.tow) this.gapTxt.textContent = `TOW ${this.gapTxt.textContent}`;
    const grip = typeof state.grip === 'number' ? ` · GRIP ${state.grip.toFixed(2)}` : '';
    this.sectionTxt.textContent = state.surface ? `${state.section} · ${state.surface}${grip}` : state.section;
    this.speedEl.textContent = Math.round(state.speedKmh);
    const charge = Math.max(0, Math.min(1, state.charge));
    this.chargeEl.style.strokeDashoffset = `${this.chargeCirc * (1 - charge)}`;
    this.chargeEl.classList.toggle('full', charge >= 0.99);
    this.boostEl.classList.toggle('on', state.boosting);
    this.boostEl.textContent = state.boosting ? 'SPARK BOOST!' : charge >= 0.99 ? 'SHIFT = BOOST' : '';
  }

  setLights(n) {
    document.getElementById('hud-count').classList.add('show');
    this.lights.forEach((el, i) => el.classList.toggle('on', i < n));
    this.countN.textContent = '';
  }

  setCount(n) {
    document.getElementById('hud-count').classList.add('show');
    if (n === '' || n === null || n === undefined) {
      this.countN.textContent = '';
      this.countN.classList.remove('go');
      return;
    }
    this.countN.textContent = n > 0 ? String(n) : 'GO!';
    this.countN.classList.toggle('go', n <= 0);
  }

  hideCount() {
    document.getElementById('hud-count').classList.remove('show');
    this.lights.forEach((el) => el.classList.remove('on'));
    this.countN.textContent = '';
  }

  /** Hide the whole driving HUD (panels, tach, countdown, minimap) — used
   *  by the results screen so nothing overlaps the table. */
  hideDriving() {
    this.root.style.display = 'none';
    document.getElementById('hud-minimap-wrap').style.display = 'none';
  }

  /** Bring the driving HUD back (new race). */
  showDriving() {
    this.root.style.display = '';
    document.getElementById('hud-minimap-wrap').style.display = '';
  }

  /** A big centre banner that fades after a couple of seconds. */
  showBanner(text, sub = '') {
    this.banner.innerHTML = `<div class="banner-main">${text}</div>${sub ? `<div class="banner-sub">${sub}</div>` : ''}`;
    this.banner.classList.add('show');
    this._bannerTimer = 2.4;
  }

  tick(dt) {
    if (this._bannerTimer > 0) {
      this._bannerTimer -= dt;
      if (this._bannerTimer <= 0) this.banner.classList.remove('show');
    }
  }

  /** A small toast under the banner (e.g. PERFECT START, WALL! CHARGE LOST). */
  showToast(text) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
    setTimeout(() => this.toast.classList.remove('show'), 1600);
  }

  /** A toast that stays up until hidden (shot mode: the callout must still
   *  be on screen when the screenshot is taken, seconds later). */
  showCallout(text) {
    this.toast.textContent = text;
    this.toast.classList.add('show');
  }

  /** Show the four grid stat cards (countdown only): top speed, launch,
   *  Spark charge rate and weight, from each car's existing spec. */
  showGridCards(cars) {
    const el = document.getElementById('hud-grid-cards');
    el.innerHTML = cars
      .map((c) => {
        const s = c.spec;
        const top = topSpeedKmh(s.top);
        const weight = Math.round(880 + s.length * 90 + s.height * 120);
        return `<div class="grid-card${c.isPlayer ? ' me' : ''}">
          <span class="grid-name" style="color:#${s.trail.toString(16).padStart(6, '0')}">${s.name}</span>
          <span>TOP ${top} km/h</span><span>LAUNCH ${'●'.repeat(s.accel)}${'○'.repeat(4 - s.accel)}</span>
          <span>SPARK ${'●'.repeat(s.drift)}${'○'.repeat(4 - s.drift)}</span><span>${weight} kg</span>
        </div>`;
      })
      .join('');
    el.classList.add('show');
  }

  hideGridCards() {
    document.getElementById('hud-grid-cards').classList.remove('show');
  }

  /** Freeze the HUD at scripted values (shot mode). */
  setStatic({ pos, lap, raceTime, bestLap, gap, section, surface, grip, speedKmh, charge, boosting }) {
    this.update({ pos, lap, raceTime, bestLap, gap, section, surface, grip, speedKmh, charge, boosting });
  }
}
