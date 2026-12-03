// SHIBUYA DRIFT — the slipstream tow: a close field you can see. When a
// car sits in the wake of the car ahead, the air lets go: the draft the
// physics step already grants grows stronger, and a faint neon stream
// — the tow ribbon — is drawn between the two cars. The car in the tow
// has its own tail-light trail brighten, so the slipstream reads in the
// frame without sound. Nothing here writes steering input.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const TOW_RANGE = 26; // metres: the tow reaches further than the plain draft
const TOW_TOP = 1.05; // extra top-speed multiplier while in the tow

/** The tow ribbon: a short additive strip stretched between two cars. */
export class SlipstreamTow {
  constructor(scene) {
    this.scene = scene;
    const geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(4 * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setIndex([0, 1, 2, 1, 3, 2]);
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uColor: { value: new THREE.Color(0x7df9ff) }, uOpacity: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = vec2(position.x, position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        void main() {
          gl_FragColor = vec4(uColor, uOpacity * 0.5);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    this.inTow = false;
    this.aheadCar = null;
    this.gapM = 0;
  }

  /** Find the car directly ahead of `car` and whether `car` sits in its wake. */
  update(car, cars, path) {
    const myProgress = car.lapTracker.progress(car.physics.s);
    let best = null;
    let bestGap = Infinity;
    for (const other of cars) {
      if (other === car) continue;
      const gap = other.lapTracker.progress(other.physics.s) - myProgress;
      if (gap > 0 && gap < TOW_RANGE && gap < bestGap) {
        best = other;
        bestGap = gap;
      }
    }
    this.aheadCar = best;
    this.gapM = best ? bestGap : 0;
    this.inTow = !!best;
    if (best) {
      // Stretch a faint ribbon from the leader's tail to the follower's nose.
      const a = best.physics.worldPosition();
      const b = car.physics.worldPosition();
      const yawA = best.physics.worldYaw();
      const side = { x: Math.cos(yawA), z: -Math.sin(yawA) };
      const w = 0.9;
      const ay = a.y + 0.7;
      const by = b.y + 0.7;
      this.positions[0] = a.x - side.x * w;
      this.positions[1] = ay;
      this.positions[2] = a.z - side.z * w;
      this.positions[3] = a.x + side.x * w;
      this.positions[4] = ay;
      this.positions[5] = a.z + side.z * w;
      this.positions[6] = b.x - side.x * w;
      this.positions[7] = by;
      this.positions[8] = b.z - side.z * w;
      this.positions[9] = b.x + side.x * w;
      this.positions[10] = by;
      this.positions[11] = b.z + side.z * w;
      this.mesh.geometry.attributes.position.needsUpdate = true;
      this.mat.uniforms.uOpacity.value = 0.55;
      this.mat.uniforms.uColor.value.setHex(best.spec.trail);
    } else {
      this.mat.uniforms.uOpacity.value = 0;
    }
    return this.inTow;
  }

  /** Extra top-speed multiplier while the car rides the tow. */
  towMultiplier() {
    return this.inTow ? TOW_TOP : 1;
  }

  /** Hide the ribbon (race reset, menu). */
  clear() {
    this.inTow = false;
    this.aheadCar = null;
    this.mat.uniforms.uOpacity.value = 0;
  }
}

/** The draft range the tow uses, for the HUD ("TOW" badge). */
export function towRange() {
  return TOW_RANGE;
}
