// SHIBUYA DRIFT — tail-light ribbons: a coloured trail that streams from
// each car's tail lights and curves through the corners. The ribbon is a
// strip rebuilt every frame from the lights' recent world positions, drawn
// additive so it glows against the blue hour.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const POINTS = CONFIG.trailLength; // 18 points, pushed ~0.9 m apart ≈ 16 m of ribbon

export class LightTrail {
  constructor(scene, color) {
    this.scene = scene;
    this.color = color;
    this.left = [];
    this.right = [];
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(POINTS * 2 * 3);
    this.alphas = new Float32Array(POINTS * 2);
    const idx = [];
    for (let i = 0; i < POINTS - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    geo.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uBright: { value: 1 },
      },
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uBright;
        varying float vAlpha;
        void main() {
          gl_FragColor = vec4(uColor, vAlpha * uBright);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  /** Record this frame's tail-light positions (world space). */
  push(left, right) {
    this.left.unshift({ x: left.x, y: left.y, z: left.z });
    this.right.unshift({ x: right.x, y: right.y, z: right.z });
    if (this.left.length > POINTS) {
      this.left.pop();
      this.right.pop();
    }
    const n = this.left.length;
    for (let i = 0; i < n; i++) {
      const v = i * 2;
      const l = this.left[i];
      const r = this.right[i];
      this.positions[v * 3] = l.x;
      this.positions[v * 3 + 1] = l.y;
      this.positions[v * 3 + 2] = l.z;
      this.positions[v * 3 + 3] = r.x;
      this.positions[v * 3 + 4] = r.y;
      this.positions[v * 3 + 5] = r.z;
      // Fade along the ribbon: brightest at the tail lights, gone at the end.
      const a = (1 - i / POINTS) * 0.35;
      this.alphas[v] = a;
      this.alphas[v + 1] = a;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.max(0, (n - 1) * 6));
  }

  clear() {
    this.left.length = 0;
    this.right.length = 0;
    this.mesh.geometry.setDrawRange(0, 0);
  }

  /** Brighten the ribbon while its car rides a tow (slipstream). */
  setBright(f) {
    this.mat.uniforms.uBright.value = Math.min(3, Math.max(1, f));
  }
}
