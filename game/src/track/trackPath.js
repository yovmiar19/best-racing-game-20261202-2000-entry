// SHIBUYA DRIFT — the track spline: a closed Catmull-Rom curve through
// hand-placed control points. One TrackPath per circuit; the registry in
// trackRegistry.js holds the points and sections of all three tracks.
// SCRAMBLE X is the figure-8 from v2: the east lobe runs at street level,
// the road climbs the Spiral Ramp, crosses OVER the start straight at the
// bridge (y = 14 m over y = 0), sweeps the elevated west lobe, then drops
// back down — so the figure-8 reads instantly on the minimap.
import * as THREE from 'three';
import { TRACKS } from './trackRegistry.js';

// The main track's control points, kept here so the default path is the
// figure-8 the v2 screenshots were taken on.
const CONTROL_POINTS = TRACKS[0].points;

/** The named sections of the main loop, as fractions of lap distance. */
export const SECTIONS = TRACKS[0].sections;

/** Which section a lap fraction u is in (main track). */
export function sectionAt(u, sections = SECTIONS) {
  const uu = ((u % 1) + 1) % 1;
  for (const s of sections) if (uu >= s.u0 && uu < s.u1) return s;
  return sections[sections.length - 1];
}

export class TrackPath {
  constructor(points = CONTROL_POINTS, sections = SECTIONS, camberedSweep = true) {
    this.sections = sections;
    this.camberedSweep = camberedSweep; // only SCRAMBLE X cambers its sweep in
    const pts = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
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

  /** Camber angle (rad) at arc distance s — the fast Expressway Sweep cambers in. */
  camberAt(s) {
    const c = this.curvatureAt(s);
    const u = this.wrapU(s / this.length);
    const sweep = this.camberedSweep && u > 0.6 && u < 0.8 ? 1 : 0;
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

  /** Full frame (point, tangent, left normal, camber) at arc distance s. */
  frameAt(s, out = {}) {
    out.point = this.pointAt(s, out.point);
    out.tangent = this.tangentAt(s, out.tangent);
    out.normal = this.normalAt(s, out.normal);
    out.camber = this.camberAt(s);
    return out;
  }
}

/** Build the one shared track path for the game (SCRAMBLE X by default). */
export function createTrackPath(def = null) {
  if (!def) return new TrackPath();
  return new TrackPath(def.points, def.sections, def.id === 'scramble');
}
