// SHIBUYA DRIFT — menus: the title screen with car select, the pause
// overlay, and the shared panel shell. Mouse (and Enter) only; driving is
// keyboard. The title shows the four cars with their stats so the pick
// means something before the lights go out.
import { CAR_SPECS, statBar } from '../cars/carSpecs.js';

export class Menus {
  constructor(onStart, onResume, onQuit) {
    this.onStart = onStart;
    this.onResume = onResume;
    this.onQuit = onQuit;
    this.selected = 'kaze';
    this.root = document.getElementById('menu');
    this.renderTitle();
  }

  renderTitle() {
    const cards = CAR_SPECS.map(
      (c) => `
      <button class="car-card ${c.id === this.selected ? 'selected' : ''}" data-car="${c.id}">
        <span class="car-swatch" style="background:#${c.body.toString(16).padStart(6, '0')};box-shadow:0 0 18px #${c.underglow.toString(16).padStart(6, '0')}"></span>
        <span class="car-name">${c.name}</span>
        <span class="car-tag">${c.tag}</span>
        <span class="car-stats">TOP ${statBar(c.top)}<br>ACC ${statBar(c.accel)}<br>GRP ${statBar(c.grip)}<br>DRF ${statBar(c.drift)}</span>
      </button>`,
    ).join('');
    this.root.innerHTML = `
      <div class="menu-inner">
        <div class="title-kicker">HIKARI-CHŌ LOOP &middot; 3 LAPS &middot; 4 CARS</div>
        <h1 class="title-main">SHIBUYA<br><span>DRIFT</span></h1>
        <p class="title-sub">Brake early. Slide clean. Turn your drift into boost.</p>
        <div class="car-row">${cards}</div>
        <button id="start-btn">START ENGINE</button>
        <div class="title-controls">Arrows / WASD drive &nbsp;&middot;&nbsp; SPACE handbrake &nbsp;&middot;&nbsp; SHIFT boost &nbsp;&middot;&nbsp; R reset &nbsp;&middot;&nbsp; ESC pause</div>
      </div>`;
    this.root.classList.add('show');
    this.root.querySelectorAll('.car-card').forEach((el) => {
      el.addEventListener('click', () => {
        this.selected = el.dataset.car;
        this.renderTitle();
      });
    });
    document.getElementById('start-btn').addEventListener('click', () => this.start());
  }

  start() {
    this.root.classList.remove('show');
    this.onStart(this.selected);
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
