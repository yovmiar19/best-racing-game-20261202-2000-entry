// SHIBUYA DRIFT — menus: the title screen with car select, track select
// and the Night Cup, the pause overlay, and the shared panel shell. Mouse
// (and Enter) only; driving is keyboard. The title shows the four cars with
// their stats so the pick means something before the lights go out.
import { CAR_SPECS, statBar } from '../cars/carSpecs.js';
import { topSpeedKmh } from '../config.js';
import { TRACKS } from '../track/trackRegistry.js';

export class Menus {
  constructor(onStart, onResume, onQuit) {
    this.onStart = onStart;
    this.onResume = onResume;
    this.onQuit = onQuit;
    this.selected = 'kaze';
    this.track = 'scramble';
    this.cup = false;
    this.root = document.getElementById('menu');
    this.renderTitle();
  }

  renderTitle() {
    const cards = CAR_SPECS.map((c) => {
      const top = topSpeedKmh(c.top);
      const weight = Math.round(880 + c.length * 90 + c.height * 120);
      return `
      <button class="car-card ${c.id === this.selected ? 'selected' : ''}" data-car="${c.id}">
        <span class="car-swatch" style="background:#${c.body.toString(16).padStart(6, '0')};box-shadow:0 0 18px #${c.underglow.toString(16).padStart(6, '0')}"></span>
        <span class="car-name">${c.name}</span>
        <span class="car-tag">${c.tag}</span>
        <span class="car-stats">TOP ${top} km/h<br>LAUNCH ${statBar(c.accel)}<br>SPARK ${statBar(c.drift)}<br>GRIP ${statBar(c.grip)} &middot; ${weight} kg</span>
      </button>`;
    }).join('');
    const tracks = TRACKS.map(
      (t) => `
      <button class="track-card ${t.id === this.track ? 'selected' : ''}" data-track="${t.id}">
        <span class="track-name">${t.name}</span>
        <span class="track-tag">${t.tagline}</span>
      </button>`,
    ).join('');
    this.root.innerHTML = `
      <div class="menu-inner">
        <div class="title-kicker">SHIBUYA NIGHT CUP &middot; 3 TRACKS &middot; 3 LAPS &middot; 4 CARS</div>
        <h1 class="title-main">SHIBUYA<br><span>DRIFT</span></h1>
        <p class="title-sub">Brake early. Slide clean. Turn your drift into boost.</p>
        <div class="track-row">${tracks}</div>
        <div class="car-row">${cards}</div>
        <button id="start-btn">${this.cup ? 'START NIGHT CUP' : 'START ENGINE'}</button>
        <button id="cup-btn" class="${this.cup ? 'on' : ''}">${this.cup ? 'NIGHT CUP: ON — 3 races, points decide it' : 'NIGHT CUP: OFF — one race'}</button>
        <div class="title-controls">Arrows / WASD drive &nbsp;&middot;&nbsp; SPACE handbrake &nbsp;&middot;&nbsp; SHIFT boost &nbsp;&middot;&nbsp; R reset &nbsp;&middot;&nbsp; ESC pause</div>
      </div>`;
    this.root.classList.add('show');
    this.root.querySelectorAll('.car-card').forEach((el) => {
      el.addEventListener('click', () => {
        this.selected = el.dataset.car;
        this.renderTitle();
      });
    });
    this.root.querySelectorAll('.track-card').forEach((el) => {
      el.addEventListener('click', () => {
        this.track = el.dataset.track;
        this.cup = false;
        this.renderTitle();
      });
    });
    document.getElementById('cup-btn').addEventListener('click', () => {
      this.cup = !this.cup;
      if (this.cup) this.track = 'scramble'; // the cup always opens on SCRAMBLE X
      this.renderTitle();
    });
    document.getElementById('start-btn').addEventListener('click', () => this.start());
  }

  start() {
    this.root.classList.remove('show');
    this.onStart(this.selected, this.track, this.cup);
  }

  showPause() {
    this.root.innerHTML = `
      <div class="menu-inner">
        <h1 class="title-main small">PAUSED</h1>
        <p class="title-sub">The loop waits for no one. Well — it waits for you.</p>
        <button id="resume-btn">RESUME</button>
        <button id="quit-btn" class="ghost">QUIT TO TITLE</button>
      </div>`;
    this.root.classList.add('show');
    document.getElementById('resume-btn').addEventListener('click', () => this.resume());
    document.getElementById('quit-btn').addEventListener('click', () => {
      this.root.classList.remove('show');
      this.onQuit();
    });
  }

  resume() {
    this.root.classList.remove('show');
    this.onResume();
  }

  hide() {
    this.root.classList.remove('show');
  }
}
