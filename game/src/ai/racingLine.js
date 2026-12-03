// SHIBUYA DRIFT — the racing line: where the fast line runs and how fast.
// The line cuts corners (outside-in-outside) and the target speed comes from
// the curvature ahead, so every car brakes early for the hairpin and flies
// the Neon Canyon flat out. Each AI car gets its own small line offset.
import { CONFIG, KMH_TO_MS, topSpeedKmh } from '../config.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Lateral offset of the racing line from the centreline at arc distance s. */
export function racingLineOffset(path, s, seed = 0) {
  // Look at the corner 25 m ahead: cut to the inside of it, then back out.
  const now = path.curvatureAt(s);
  const turn = turnDirection(path, s + 10);
  const inside = -turn * 3.2;
  const blend = clamp01(now * 90);
  const wobble = Math.sin(s * 0.05 + seed * 6.28) * 0.9;
  return inside * blend + wobble;
}

/** +1 when the track turns left here, -1 when it turns right, 0 on a straight. */
export function turnDirection(path, s) {
  const t0 = path.tangentAt(s);
  const t1 = path.tangentAt(s + 12);
  // The Y of t0 x t1 tells which way the tangent rotates in the XZ plane:
  // positive is a left turn (the track's left normal is (-tz, 0, tx)).
  const cross = t0.z * t1.x - t0.x * t1.z;
  return Math.abs(cross) < 0.002 ? 0 : cross > 0 ? 1 : -1;
}

/** Target speed (m/s) at arc distance s for a car with this grip stat. */
export function targetSpeed(path, s, gripStat, topKmh) {
  // Look ahead: the slowest corner in the next 60 m sets the speed now.
  let maxCurv = 0;
  for (let d = 0; d <= 60; d += 10) {
    maxCurv = Math.max(maxCurv, path.curvatureAt(s + d));
  }
  const top = topKmh * KMH_TO_MS;
  if (maxCurv < 0.002) return top;
  // v = sqrt(a_lat / curvature); lateral grip grows with the grip stat.
  const aLat = 14 + gripStat * 2.0;
  const corner = Math.sqrt(aLat / Math.max(maxCurv, 0.002));
  return Math.min(top, corner);
}

/** The AI's ideal speed through a corner of this curvature, in km/h. */
export function cornerSpeedKmh(curvature, gripStat) {
  if (curvature < 0.002) return 999;
  return Math.sqrt((14 + gripStat * 2.0) / curvature) * 3.6;
}

export { clamp };
