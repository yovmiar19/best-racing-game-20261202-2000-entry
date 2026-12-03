// SHIBUYA DRIFT — speed lines: a DOM overlay of streaks at the screen
// edges that fades in above ~140 km/h, so speed reads in the frame itself.
export class SpeedLines {
  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'speedlines';
    this.el.innerHTML = '<div class="sl-left"></div><div class="sl-right"></div>';
    document.getElementById('fx').appendChild(this.el);
    this.intensity = 0;
  }

  /** speedKmh drives the opacity; boost pushes it further. */
  set(speedKmh, boosting) {
    const target = Math.max(0, Math.min(1, (speedKmh - 130) / 70)) * (boosting ? 1.25 : 1);
    this.intensity += (Math.min(1, target) - this.intensity) * 0.12;
    this.el.style.opacity = this.intensity.toFixed(3);
  }

  hide() {
    this.el.style.opacity = '0';
    this.intensity = 0;
  }
}
