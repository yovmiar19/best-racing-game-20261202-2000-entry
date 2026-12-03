// SHIBUYA DRIFT — skid marks: black arcs that stay on the road where a car
// drifted. Each drift lays a ribbon of quads between the rear wheels' past
// positions; the oldest segments fade out once the buffer is full, so the
// scramble crossing keeps its scars without growing forever.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const MAX = CONFIG.maxSkidSegments; // quads

export class SkidMarks {
  constructor(scene) {
    this.scene = scene;
    this.geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(MAX * 4 * 3);
    this.alphas = new Float32Array(MAX * 4);
    this.indices = new Uint32Array(MAX * 6);
    for (let i = 0; i < MAX; i++) {
      const v = i * 4;
      const f = i * 6;
      this.indices[f] = v;
      this.indices[f + 1] = v + 1;
      this.indices[f + 2] = v + 2;
      this.indices[f + 3] = v + 1;
      this.indices[f + 4] = v + 3;
      this.indices[f + 5] = v + 2;
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    this.geo.setIndex(new THREE.BufferAttribute(this.indices, 1));
    this.geo.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          gl_FragColor = vec4(0.02, 0.02, 0.03, vAlpha);
        }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.head = 0;
    this.count = 0;
    this.last = new Map(); // car id -> last left/right wheel positions
  }

  /** Lay one quad strip between the two rear wheels' previous and current spots. */
  add(carId, leftNow, rightNow) {
    const prev = this.last.get(carId);
    if (!prev) {
      this.last.set(carId, { left: { ...leftNow }, right: { ...rightNow } });
      return;
    }
    const i = this.head;
    const v = i * 4;
    // Quad: prev-left, prev-right, now-left, now-right, hugging the road.
    this.positions[v * 3] = prev.left.x;
    this.positions[v * 3 + 1] = prev.left.y + 0.05;
    this.positions[v * 3 + 2] = prev.left.z;
    this.positions[v * 3 + 3] = prev.right.x;
    this.positions[v * 3 + 4] = prev.right.y + 0.05;
    this.positions[v * 3 + 5] = prev.right.z;
    this.positions[v * 3 + 6] = leftNow.x;
    this.positions[v * 3 + 7] = leftNow.y + 0.05;
    this.positions[v * 3 + 8] = leftNow.z;
    this.positions[v * 3 + 9] = rightNow.x;
    this.positions[v * 3 + 10] = rightNow.y + 0.05;
    this.positions[v * 3 + 11] = rightNow.z;
    // Taper the alpha so the strip fades at its ends.
    this.alphas[v] = 0.55;
    this.alphas[v + 1] = 0.55;
    this.alphas[v + 2] = 0.55;
    this.alphas[v + 3] = 0.55;
    this.head = (this.head + 1) % MAX;
    this.count = Math.min(MAX, this.count + 1);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
    this.geo.setDrawRange(0, this.count * 6);
    prev.left = { ...leftNow };
    prev.right = { ...rightNow };
  }

  /** Stop tracking a car (it left the drift or the race reset). */
  clearCar(carId) {
    this.last.delete(carId);
  }

  clearAll() {
    this.head = 0;
    this.count = 0;
    this.geo.setDrawRange(0, 0);
    this.last.clear();
  }
}
