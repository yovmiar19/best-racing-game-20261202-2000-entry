// SHIBUYA DRIFT — arcade car physics on the track spline.
// A car lives in track space: s = arc distance along the loop, d = lateral
// offset from the centreline, heading = yaw relative to the track tangent.
// Steering swings the heading; grip pulls it back; the handbrake drops the
// grip so the car slides — slip angle times speed fills the charge meter,
// and a wall touch cancels it. Boost spends the charge for extra top speed.
import * as THREE from 'three';
import { CONFIG, KMH_TO_MS, MS_TO_KMH, topSpeedKmh, accelMs2 } from '../config.js';

export class DriftPhysics {
  constructor(spec, path) {
    this.spec = spec;
    this.path = path;
    this.reset(0, 0);
    this.topSpeed = topSpeedKmh(spec.top) * KMH_TO_MS;
    this.accel = accelMs2(spec.accel);
    this.charge = 0;
    this.boostTimer = 0;
    this.drifting = false;
    this.slipAngle = 0;
    this.wallHit = false; // set true the frame a wall is touched
    this.wallCooldown = 0;
    this.speedKmh = 0;
  }

  reset(s, d) {
    this.s = s;
    this.d = d;
    this.heading = 0; // rad, relative to the tangent; + = nose left
    this.speed = 0;
    this.charge = 0;
    this.boostTimer = 0;
    this.drifting = false;
    this.slipAngle = 0;
    this.wallHit = false;
    this.wallCooldown = 0;
    this.distance = 0;
  }

  /** One physics step. input: {steer -1..1, throttle 0..1, brake, handbrake, boost}. */
  update(dt, input, topMultiplier = 1) {
    this.wallHit = false;
    this.wallCooldown = Math.max(0, this.wallCooldown - dt);
    const gripStat = this.spec.grip;
    const driftStat = this.spec.drift;

    // --- Steering: heading swings, grip pulls it back to the tangent. ------
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 12, 0, 1);
    const steerAuthority = CONFIG.steerRate * (0.55 + 0.45 * driftStat * 0.25);
    let grip = CONFIG.gripAlign * (0.7 + gripStat * 0.18);
    if (input.handbrake) {
      grip = CONFIG.handbrakeGrip;
      this.heading += input.steer * CONFIG.handbrakeSteer * steerAuthority * speedFactor * dt;
    } else {
      this.heading += input.steer * steerAuthority * speedFactor * dt;
    }
    // Grip realigns the car to the tangent; drifting resists it.
    const align = grip * (input.handbrake ? 0.35 : 1);
    this.heading -= this.heading * Math.min(1, align * dt);
    this.heading = THREE.MathUtils.clamp(this.heading, -0.85, 0.85);
    this.slipAngle = this.heading;

    // --- Longitudinal: throttle, brake, drag, boost. -----------------------
    const boosting = this.boostTimer > 0;
    if (this.boostTimer > 0) this.boostTimer -= dt;
    let top = this.topSpeed * topMultiplier;
    if (boosting) top *= CONFIG.boostTopMultiplier;
    if (input.throttle > 0 && this.speed < top) {
      this.speed += this.accel * (boosting ? 1.4 : 1) * input.throttle * dt * (1 - this.speed / (top * 1.15));
    }
    if (input.brake) this.speed -= CONFIG.brakeDecel * dt;
    this.speed -= this.speed * CONFIG.drag * dt;
    if (input.throttle <= 0 && !input.brake) this.speed -= CONFIG.offThrottleDrag * dt;
    // Drifting scrubs speed: the wider the slip, the more it costs.
    if (this.drifting) this.speed -= Math.abs(this.slipAngle) * 6 * dt;
    if (this.speed < 0) this.speed = 0;

    // --- Boost trigger ------------------------------------------------------
    if (input.boost && this.charge >= 0.99 && this.boostTimer <= 0) {
      this.boostTimer = CONFIG.boostSeconds;
      this.charge = 0;
    }

    // --- Drift charge --------------------------------------------------------
    const speedKmh = this.speed * MS_TO_KMH;
    this.speedKmh = speedKmh;
    this.drifting =
      input.handbrake &&
      Math.abs(this.slipAngle) > CONFIG.driftMinAngle &&
      speedKmh > CONFIG.driftMinSpeedKmh;
    if (this.drifting && this.wallCooldown <= 0) {
      this.charge = Math.min(
        1,
        this.charge +
          Math.abs(this.slipAngle) * (speedKmh / 100) * CONFIG.chargeRate * dt * (0.7 + driftStat * 0.15),
      );
    }

    // --- Move along the track ----------------------------------------------
    // The body yaws (heading) but the velocity follows the road much more
    // closely: a 35-degree drift only points the velocity ~12 degrees off
    // the road, so a drift holds through a corner instead of sliding
    // straight into the wall. The heading is the visual slip angle and
    // what fills the charge; the velocity is what moves the car.
    const velAngle = this.heading * 0.35;
    const forward = this.speed * Math.cos(velAngle);
    const lateral = this.speed * Math.sin(velAngle);
    this.s = this.path.wrapS(this.s + forward * dt);
    this.d += lateral * dt;
    this.distance += Math.max(0, forward * dt);

    // --- Walls: clamp the lateral offset, punish a hard touch. --------------
    const limit = CONFIG.roadHalfWidth - CONFIG.carHalfWidth;
    if (Math.abs(this.d) > limit) {
      const hard = Math.abs(lateral) > 3 || this.speedKmh > 60;
      this.d = Math.sign(this.d) * limit;
      if (hard && this.wallCooldown <= 0) {
        this.wallHit = true;
        this.wallCooldown = 0.7;
        this.speed *= CONFIG.wallSpeedKeep;
        this.charge = 0; // wall contact cancels the charge
        this.heading *= 0.4;
      }
    }
  }

  /** World position of the car's centre, from track space. */
  worldPosition(out = new THREE.Vector3()) {
    const f = this.path.frameAt(this.s);
    out.set(
      f.point.x + f.normal.x * this.d,
      f.point.y,
      f.point.z + f.normal.z * this.d,
    );
    return out;
  }

  /** World yaw (rad) of the car: tangent direction plus slip angle. */
  worldYaw() {
    const t = this.path.tangentAt(this.s);
    return Math.atan2(t.x, t.z) + this.heading;
  }

  /** Camber roll at the car's position. */
  camber() {
    return this.path.camberAt(this.s);
  }
}
