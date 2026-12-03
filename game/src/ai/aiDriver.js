// SHIBUYA DRIFT — the AI driver: steering, braking, rubber-band, draft.
// Each AI car follows the racing line at its own target speed, with a small
// per-car skill variation so the field doesn't run single file. A gentle
// rubber-band keeps the pack close, and slipstream gives +6% top speed
// within 12 m behind another car. AI drivers drift-charge through corners
// and spend the boost on the straights after the hairpin and the spiral.
import { CONFIG, MS_TO_KMH } from '../config.js';
import { racingLineOffset, targetSpeed, turnDirection } from './racingLine.js';

export class AiDriver {
  constructor(spec, skillSeed = 0) {
    this.spec = spec;
    // Skill variation: braking point and line offset differ per car.
    this.skill = 0.94 + ((skillSeed * 7919) % 100) / 100 * 0.1; // 0.94..1.04
    this.lineSeed = skillSeed;
    this.boostHold = 0;
  }

  /** Produce an input for this car's physics step. */
  drive(dt, car, path, race) {
    const input = { steer: 0, throttle: 0, brake: false, handbrake: false, boost: false };
    const s = car.s;
    const topKmh = car.topSpeed * MS_TO_KMH;

    // Rubber-band: target speed scales with the gap to the player.
    let band = 1;
    if (race && race.player) {
      const gap = race.playerProgress - carProgress(car);
      band = gap > 0 ? CONFIG.rubberBandBehind : CONFIG.rubberBandAhead;
      band = 1 + (band - 1) * Math.min(1, Math.abs(gap) / 60);
    }
    const want = targetSpeed(path, s, this.spec.grip, topKmh) * this.skill * band;

    // Steering: aim at the racing line a short way ahead.
    const lookAhead = 14 + car.speed * 0.5;
    const targetD = racingLineOffset(path, s + lookAhead, this.lineSeed);
    const currentD = car.d;
    const dError = targetD - currentD;
    // Desired heading: point toward the line, plus a touch of corner anticipation.
    const turn = turnDirection(path, s + 10);
    const desiredHeading = THREE_CLAMP(dError * 0.06 + turn * 0.06, -0.5, 0.5);
    const headingError = desiredHeading - car.heading;
    input.steer = THREE_CLAMP(headingError * 2.4, -1, 1);

    // Speed: throttle or brake toward the target speed.
    if (car.speed < want) {
      input.throttle = 1;
    } else if (car.speed > want * 1.04) {
      input.brake = true;
    } else {
      input.throttle = 0.35;
    }

    // Drift-charge through sharp corners: handbrake + steer when the corner
    // ahead is tight and we carry speed. While drifting the AI holds the
    // BODY at ~25 deg slip into the corner (the velocity follows the road
    // at a third of that angle), and eases off near the wall so the drift
    // carries through the corner instead of grinding the barrier.
    const curvAhead = path.curvatureAt(s + 18);
    const wantDrift = curvAhead > 0.012 && car.speedKmh > 80;
    if (wantDrift && Math.abs(car.d) < 4.2) {
      input.handbrake = true;
      const slipTarget = turn * 0.45;
      input.steer = THREE_CLAMP((slipTarget - car.heading) * 2.0, -1, 1);
    }

    // Spend the boost on a straight after the hairpin or the spiral.
    const u = path.wrapU(s / path.length);
    const onStraight = (u > 0.02 && u < 0.17) || (u > 0.62 && u < 0.75);
    if (onStraight && car.charge >= 0.99) input.boost = true;

    return input;
  }
}

function carProgress(car) {
  return car.lapTracker ? car.lapTracker.progress(car.s) : car.s;
}

const THREE_CLAMP = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
