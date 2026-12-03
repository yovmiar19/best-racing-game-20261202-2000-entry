// SHIBUYA DRIFT — the Hikari-cho Loop: a figure-8 circuit with an overpass.
// The track is a closed Catmull-Rom spline through hand-placed control points.
// The east lobe runs at street level; the road climbs the Spiral Ramp, crosses
// OVER the start straight at the bridge (y = 14 m over y = 0), sweeps the
// elevated west lobe, then drops back down — so the figure-8 reads instantly
// on the minimap and the bridge is the whole point of the track.
import * as THREE from 'three';

// Control points (x, height, z). The loop starts at the crossing (0,0,0),
// runs the east lobe counter-clockwise, climbs onto the bridge, runs the
// west lobe, and drops back to the crossing. Total length ~1.9 km.
const CONTROL_POINTS = [
  [0, 0, 0], // crossing, LOW pass (start line is just past this)
  [105, 0, 102], // Neon Canyon straight, drafting zone
  [225, 0, 96],
  [306, 0, 42], // braking for the Scramble Hairpin
  [324, 0, -42], // hairpin apex, ~160 deg right, across the zebra crossing
  [264, 0, -102], // hairpin exit
  [165, 1, -120], // Canal Esses, left
  [75, 4, -84], // Esses, right — Spiral Ramp begins to climb
  [-15, 8, -108], // ramp climbing, tightening
  [-90, 12, -90],
  [0, 14, 0], // OVERPASS: crosses over the start straight below
  [-105, 14, 24], // Expressway Sweep, banked left
  [-210, 14, 66],
  [-300, 13, 24], // west end
  [-306, 10, -60], // Tower Drop begins
  [-255, 5, -114], // downhill
  [-165, 0, -132], // 90 deg left at the foot of Akari Tower
  [-150, 0, -10], // Alley Chicane, right-left under lanterns
  [-60, 0, 30], // chicane exit, back toward the crossing
];

/** The named sections of the loop, as fractions of lap distance (u in 0..1). */
export const SECTIONS = [
  { name: 'Neon Canyon', u0: 0.0, u1: 0.19 },
  { name: 'Scramble Hairpin', u0: 0.19, u1: 0.3 },
  { name: 'Canal Esses', u0: 0.3, u1: 0.4 },
  { name: 'Spiral Ramp', u0: 0.4, u1: 0.545 },
  { name: 'Overpass', u0: 0.545, u1: 0.61 },
  { name: 'Expressway Sweep', u0: 0.61, u1: 0.77 },
  { name: 'Tower Drop', u0: 0.77, u1: 0.87 },
  { name: 'Alley Chicane', u0: 0.87, u1: 1.0 },
];

/** Which section a lap fraction u is in. */
export function sectionAt(u) {
  const uu = ((u % 1) + 1) % 1;
  for (const s of SECTIONS) if (uu >= s.u0 && uu < s.u1) return s;
  return SECTIONS[SECTIONS.length - 1];
}

export class TrackPath {
  constructor() {
    const pts = CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
    this.length = this.curve.getLength();
    // Pre-sample curvature so target speeds are cheap: 720 samples around the loop.
    this.samples = 720;
    this.curv = new Float32Array(this.samples);
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const p2 = new THREE.Vector3();
    for (let i = 0; i < this.samples; i++) {
      const u = i / this.samples;
      const du = 1 / this.samples;
      this.curve.getPointAt((u - du + 1) % 1, p0);
      this.curve.getPointAt(u, p1);
      this.curve.getPointAt((u + du) % 1, p2);
      const a = p1.clone().sub(p0);
      const b = p2.clone().sub(p1);
      const angle = a.angleTo(b);
      const seg = (a.length() + b.length()) / 2 || 1;
      this.curv[i] = angle / seg; // radians per metre; hairpin ~0.02, straight ~0
    }
  }

  /** Point on the centreline at arc distance s (metres, wraps). */
  pointAt(s, out = new THREE.Vector3()) {
    return this.curve.getPointAt(this.wrapU(s / this.length), out);
  }

  /** Unit tangent at arc distance s. */
  tangentAt(s, out = new THREE.Vector3()) {
    return this.curve.getTangentAt(this.wrapU(s / this.length), out);
  }

  /** Left-hand normal (horizontal) at arc distance s. */
  normalAt(s, out = new THREE.Vector3()) {
    const t = this.tangentAt(s, out);
    const x = t.x;
    const z = t.z;
    out.set(-z, 0, x);
    return out.normalize();
  }

  /** Curvature (rad/m) at arc distance s, smoothed over a short window. */
  curvatureAt(s) {
    const i = Math.floor(this.wrapU(s / this.length) * this.samples);
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += this.curv[(i + k + this.samples) % this.samples];
    return sum / 5;
  }

  /** Banking angle (rad) at arc distance s — the fast Expressway Sweep banks in. */
  bankAt(s) {
    const c = this.curvatureAt(s);
    const u = this.wrapU(s / this.length);
    const sweep = u > 0.6 && u < 0.8 ? 1 : 0;
    return THREE.MathUtils.clamp(c * 160, -0.16, 0.16) * (0.4 + 0.6 * sweep);
  }

  /** Height of the centreline at arc distance s. */
  heightAt(s) {
    return this.pointAt(s).y;
  }

  /** Wrap an arc distance into [0, length). */
  wrapS(s) {
    return ((s % this.length) + this.length) % this.length;
  }

  /** Wrap a lap fraction into [0, 1). */
  wrapU(u) {
    return ((u % 1) + 1) % 1;
  }

  /** Full frame (point, tangent, left normal, bank) at arc distance s. */
  frameAt(s, out = {}) {
    out.point = this.pointAt(s, out.point);
    out.tangent = this.tangentAt(s, out.tangent);
    out.normal = this.normalAt(s, out.normal);
    out.bank = this.bankAt(s);
    return out;
  }
}

/** Build the one shared track path for the game. */
export function createTrackPath() {
  return new TrackPath();
}
