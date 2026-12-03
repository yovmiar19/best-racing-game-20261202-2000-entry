// SHIBUYA DRIFT — tyre smoke: a pool of soft billboard sprites that puff
// from the rear wheels while a car drifts, tinted by the neon around it,
// then rise and fade. No textures are loaded: the sprite is a canvas radial.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const POOL = 240;

export class TireSmoke {
  constructor(scene) {
    this.scene = scene;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.6, 'rgba(230,230,245,0.4)');
    grad.addColorStop(1, 'rgba(230,230,245,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    this.tex = new THREE.CanvasTexture(c);
    this.puffs = [];
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const spr = new THREE.Sprite(mat);
      spr.visible = false;
      scene.add(spr);
      this.puffs.push({ spr, life: 0, max: 1, grow: 1 });
    }
    this.next = 0;
  }

  /** Puff smoke at a wheel position, tinted by the nearby neon colour. */
  spawn(pos, tint = 0xcfd4ff, big = 1) {
    const p = this.puffs[this.next];
    this.next = (this.next + 1) % POOL;
    p.spr.visible = true;
    p.spr.position.copy(pos);
    p.spr.position.y += 0.25;
    p.spr.material.color.setHex(tint);
    p.spr.material.opacity = 0.75;
    const scale = (0.9 + Math.random() * 0.7) * big;
    p.spr.scale.set(scale, scale, 1);
    p.life = CONFIG.smokeLife * (0.7 + Math.random() * 0.6);
    p.max = p.life;
    p.grow = 2.2 + Math.random();
  }

  update(dt) {
    for (const p of this.puffs) {
      if (!p.spr.visible) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.spr.visible = false;
        continue;
      }
      const t = 1 - p.life / p.max;
      p.spr.position.y += dt * 1.1;
      const s = p.spr.scale.x + p.grow * dt;
      p.spr.scale.set(s, s, 1);
      p.spr.material.opacity = 0.75 * (1 - t) * (1 - t);
    }
  }
}
