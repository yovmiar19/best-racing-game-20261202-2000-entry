// SHIBUYA DRIFT — the chase camera: lags behind the car, swings out during
// drifts, kicks the FOV with speed and boost, and shakes on wall contact.
// The car is always framed low in the shot with the road ahead in view.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.pos = new THREE.Vector3(0, 4, -12);
    this.look = new THREE.Vector3();
    this.shake = 0;
    this.fov = CONFIG.fovBase;
    this.boostKick = 0;
  }

  /** A hard knock: shake the camera for a moment. */
  addShake(amount) {
    this.shake = Math.min(1, this.shake + amount);
  }

  /** Follow the player's car. dt is seconds; speedKmh drives the FOV. */
  update(dt, carPos, carYaw, speedKmh, boosting, drifting, slipAngle) {
    // Desired spot: behind the car, a touch high, swung out by the drift.
    const back = new THREE.Vector3(-Math.sin(carYaw), 0, -Math.cos(carYaw));
    const swing = drifting ? THREE.MathUtils.clamp(slipAngle * 1.4, -0.5, 0.5) : 0;
    const side = new THREE.Vector3(-Math.cos(carYaw), 0, Math.sin(carYaw));
    const target = carPos
      .clone()
      .addScaledVector(back, CONFIG.camDistance)
      .addScaledVector(side, swing * 3.2);
    target.y = carPos.y + CONFIG.camHeight;
    // Lag: the camera chases its target instead of snapping to it.
    const k = 1 - Math.exp(-CONFIG.camLag * dt);
    this.pos.lerp(target, k);
    // Look ahead of the car, down the road.
    const lookTarget = carPos
      .clone()
      .addScaledVector(new THREE.Vector3(Math.sin(carYaw), 0, Math.cos(carYaw)), 14);
    lookTarget.y = carPos.y + 1.1;
    this.look.lerp(lookTarget, 1 - Math.exp(-8 * dt));
    // Shake decays; apply a small random offset while it lasts.
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const sh = this.shake * this.shake * 0.45;
    const ox = (Math.random() - 0.5) * sh;
    const oy = (Math.random() - 0.5) * sh;
    this.camera.position.set(this.pos.x + ox, this.pos.y + oy, this.pos.z);
    this.camera.lookAt(this.look.x + ox, this.look.y + oy, this.look.z);
    // FOV: 68 at rest, 88 flat out, +6 kick while boosting.
    const speedT = THREE.MathUtils.clamp(speedKmh / 190, 0, 1);
    const wantFov = CONFIG.fovBase + (CONFIG.fovTop - CONFIG.fovBase) * speedT + (boosting ? CONFIG.fovBoostKick : 0);
    this.fov += (wantFov - this.fov) * Math.min(1, dt * 4);
    if (Math.abs(this.fov - this.camera.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Snap the camera behind a car (used when a shot or a reset teleports it). */
  snap(carPos, carYaw) {
    const back = new THREE.Vector3(-Math.sin(carYaw), 0, -Math.cos(carYaw));
    this.pos.copy(carPos).addScaledVector(back, CONFIG.camDistance);
    this.pos.y = carPos.y + CONFIG.camHeight;
    this.look.copy(carPos);
    this.camera.position.copy(this.pos);
    this.camera.lookAt(this.look);
  }
}
