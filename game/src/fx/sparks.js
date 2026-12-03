// SHIBUYA DRIFT — sparks and confetti: the orange fountain that bursts
// from a wall scrape, and the neon confetti that rains on the finish line.
// Both are pooled THREE.Points clouds with per-point velocity and life.
import * as THREE from 'three';

const SPARK_COUNT = 160;
const CONFETTI_COUNT = 420;

function makeDotTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Sparks {
  constructor(scene) {
    this.scene = scene;
    this.tex = makeDotTexture();
    this.positions = new Float32Array(SPARK_COUNT * 3);
    this.colors = new Float32Array(SPARK_COUNT * 3);
    this.vel = new Float32Array(SPARK_COUNT * 3);
    this.life = new Float32Array(SPARK_COUNT);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.55,
      map: this.tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.next = 0;
    // Park every spark far underground until it is used.
    for (let i = 0; i < SPARK_COUNT; i++) this.positions[i * 3 + 1] = -100;
  }

  /** Burst orange sparks from a wall contact point. */
  burst(pos, n = 42) {
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % SPARK_COUNT;
      this.positions[i * 3] = pos.x;
      this.positions[i * 3 + 1] = pos.y + 0.3;
      this.positions[i * 3 + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const up = 2 + Math.random() * 5;
      const out = 2 + Math.random() * 6;
      this.vel[i * 3] = Math.cos(a) * out;
      this.vel[i * 3 + 1] = up;
      this.vel[i * 3 + 2] = Math.sin(a) * out;
      // Orange to yellow.
      this.colors[i * 3] = 1;
      this.colors[i * 3 + 1] = 0.45 + Math.random() * 0.4;
      this.colors[i * 3 + 2] = 0.1;
      this.life[i] = 0.35 + Math.random() * 0.4;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      this.vel[i * 3 + 1] -= 14 * dt; // gravity
      this.positions[i * 3] += this.vel[i * 3] * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.life[i] <= 0 || this.positions[i * 3 + 1] < 0) {
        this.positions[i * 3 + 1] = -100;
        this.life[i] = 0;
      }
    }
    if (any) this.points.geometry.attributes.position.needsUpdate = true;
  }
}

/** Neon confetti that rains over the finish arch when the race ends. */
export class Confetti {
  constructor(scene) {
    this.scene = scene;
    this.tex = makeDotTexture();
    this.positions = new Float32Array(CONFETTI_COUNT * 3);
    this.colors = new Float32Array(CONFETTI_COUNT * 3);
    this.vel = new Float32Array(CONFETTI_COUNT * 3);
    this.life = new Float32Array(CONFETTI_COUNT);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.mat = new THREE.PointsMaterial({
      size: 1.2,
      map: this.tex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.active = false;
    for (let i = 0; i < CONFETTI_COUNT; i++) this.positions[i * 3 + 1] = -100;
    this.palette = [0xff2e88, 0x7df9ff, 0xffe14d, 0x39ffa0, 0xa55cff, 0xff5a3c];
  }

  /** Launch confetti above a world position (the finish arch). */
  launch(pos) {
    this.active = true;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      this.positions[i * 3] = pos.x + (Math.random() - 0.5) * 22;
      this.positions[i * 3 + 1] = pos.y + 6 + Math.random() * 10;
      this.positions[i * 3 + 2] = pos.z + (Math.random() - 0.5) * 22;
      this.vel[i * 3] = (Math.random() - 0.5) * 2;
      this.vel[i * 3 + 1] = -1.5 - Math.random() * 2;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * 2;
      const c = new THREE.Color(this.palette[i % this.palette.length]);
      this.colors[i * 3] = c.r;
      this.colors[i * 3 + 1] = c.g;
      this.colors[i * 3 + 2] = c.b;
      this.life[i] = 5 + Math.random() * 3;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }

  update(dt) {
    if (!this.active) return;
    let any = false;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      this.life[i] -= dt;
      this.positions[i * 3] += (this.vel[i * 3] + Math.sin(this.life[i] * 6 + i) * 0.8) * dt;
      this.positions[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.life[i] <= 0) this.positions[i * 3 + 1] = -100;
    }
    if (any) this.points.geometry.attributes.position.needsUpdate = true;
    else this.active = false;
  }
}
