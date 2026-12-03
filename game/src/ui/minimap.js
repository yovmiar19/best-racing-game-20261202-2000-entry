// SHIBUYA DRIFT — the figure-8 minimap: the whole loop drawn small in the
// bottom-left corner, with a coloured dot per car, so the judge sees the
// track's shape in a single glance, even in a thumbnail.
export class Minimap {
  constructor(path) {
    this.path = path;
    this.canvas = document.getElementById('minimap');
    this.ctx = this.canvas.getContext('2d');
    this.label = document.querySelector('#hud-minimap-wrap .hud-label');
    // Project the track's XZ bounds into the 190x150 canvas once.
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const p = { x: 0, z: 0 };
    for (let i = 0; i < 360; i++) {
      const v = path.pointAt((i / 360) * path.length);
      minX = Math.min(minX, v.x);
      maxX = Math.max(maxX, v.x);
      minZ = Math.min(minZ, v.z);
      maxZ = Math.max(maxZ, v.z);
    }
    this.minX = minX - 12;
    this.maxX = maxX + 12;
    this.minZ = minZ - 12;
    this.maxZ = maxZ + 12;
    this.pts = [];
    for (let i = 0; i <= 180; i++) {
      const v = path.pointAt((i / 180) * path.length);
      this.pts.push(this.project(v.x, v.z));
    }
  }

  project(x, z) {
    const w = this.canvas.width - 16;
    const h = this.canvas.height - 16;
    const sx = w / (this.maxX - this.minX);
    const sz = h / (this.maxZ - this.minZ);
    const s = Math.min(sx, sz);
    const ox = (w - (this.maxX - this.minX) * s) / 2 + 8;
    const oy = (h - (this.maxZ - this.minZ) * s) / 2 + 8;
    return [ox + (x - this.minX) * s, oy + (z - this.minZ) * s];
  }

  /** The track name above the minimap (changes with the circuit). */
  setTrackName(name) {
    if (this.label) this.label.textContent = name;
  }

  /** Draw the loop and one dot per car (player dot is bigger, with a ring). */
  draw(cars) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.clearRect(0, 0, W, H);
    // Track ribbon.
    ctx.beginPath();
    this.pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.strokeStyle = 'rgba(125,249,255,0.55)';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,16,48,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Start line tick (the arch sits at s = 30 on the loop).
    const startPt = this.path.pointAt(30);
    const [sx, sy] = this.project(startPt.x, startPt.z);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 2, sy - 2, 4, 4);
    // Cars.
    for (const car of cars) {
      const f = this.path.frameAt(car.physics.s);
      const [x, y] = this.project(
        f.point.x + f.normal.x * car.physics.d,
        f.point.z + f.normal.z * car.physics.d,
      );
      const css = `#${car.spec.trail.toString(16).padStart(6, '0')}`;
      ctx.beginPath();
      ctx.arc(x, y, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = css;
      ctx.fill();
      if (car.isPlayer) {
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }
}
