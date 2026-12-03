// SHIBUYA DRIFT — shot mode: drives the real game to four exact moments
// for the screenshots (?shot=1..4), with a fixed seed and scripted states.
// The scenes are built from the game's own physics state, HUD and FX —
// nothing is composited or borrowed. After setup the game freezes so the
// frame is identical every time it is captured.
import { CONFIG } from './config.js';
import { sectionAt } from './track/trackPath.js';
import { formatTime } from './track/checkpoints.js';
import { renderResults } from './ui/results.js';
import { updateBillboard } from './track/cityScenery.js';

/** Rear-wheel world positions for a car (for smoke and skid marks). */
function wheelPoints(car) {
  const p = car.physics.worldPosition();
  const yaw = car.physics.worldYaw();
  const fwd = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  const W = car.spec.width;
  const L = car.spec.length;
  const mk = (side) => ({
    x: p.x + right.x * side * (W / 2) + fwd.x * (-L * 0.32),
    y: p.y,
    z: p.z + right.z * side * (W / 2) + fwd.z * (-L * 0.32),
  });
  return { left: mk(-1), right: mk(1) };
}

/** Tail-light world positions for a car (for the light trails). */
function tailPoints(car) {
  const p = car.physics.worldPosition();
  const yaw = car.physics.worldYaw();
  const fwd = { x: Math.sin(yaw), z: Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  const W = car.spec.width;
  const L = car.spec.length;
  const mk = (side) => ({
    x: p.x + right.x * side * (W * 0.32) + fwd.x * (-L * 0.46),
    y: p.y + car.spec.height * 0.52,
    z: p.z + right.z * side * (W * 0.32) + fwd.z * (-L * 0.46),
  });
  return { left: mk(-1), right: mk(1) };
}

/** World point on the track at arc distance s and lateral offset d. */
function trackPoint(path, s, d, yOff = 0) {
  const f = path.frameAt(s);
  return {
    x: f.point.x + f.normal.x * d,
    y: f.point.y + yOff,
    z: f.point.z + f.normal.z * d,
  };
}

/** Lay skid marks along an arc behind a car, at its lateral offset. */
function seedSkids(ctx, car, fromS, toS) {
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const s = fromS + ((toS - fromS) * i) / steps;
    const f = ctx.path.frameAt(s);
    const cx = f.point.x + f.normal.x * car.physics.d;
    const cz = f.point.z + f.normal.z * car.physics.d;
    const w = 0.85;
    ctx.fx.skids.add(
      car.spec.id,
      { x: cx - f.normal.x * w, y: f.point.y, z: cz - f.normal.z * w },
      { x: cx + f.normal.x * w, y: f.point.y, z: cz + f.normal.z * w },
    );
  }
}

/** Fill a car's light trail with its recent path (oldest first). */
function seedTrail(ctx, car) {
  const trail = ctx.fx.trails[car.spec.id];
  if (!trail) return;
  for (let i = CONFIG.trailLength - 1; i >= 0; i--) {
    const s = car.physics.s - i * 1.4;
    const f = ctx.path.frameAt(s);
    const cx = f.point.x + f.normal.x * car.physics.d;
    const cz = f.point.z + f.normal.z * car.physics.d;
    const y = f.point.y + car.spec.height * 0.52;
    const w = 0.6;
    trail.push(
      { x: cx - f.normal.x * w, y, z: cz - f.normal.z * w },
      { x: cx + f.normal.x * w, y, z: cz + f.normal.z * w },
    );
  }
}

/** Puff smoke along an arc (a drift that just happened). */
function seedSmoke(ctx, fromS, toS, d, n = 26) {
  for (let i = 0; i < n; i++) {
    const s = fromS + ((toS - fromS) * i) / n;
    const p = trackPoint(ctx.path, s, d, 0.3);
    ctx.fx.smoke.spawn(p, 0xcfd4ff, 1.8);
  }
}

/** Place a car at a scripted track state (no driving involved). */
function placeCar(ctx, car, s, d, heading, speedKmh, charge = 0, lap = 2) {
  car.physics.reset(s, d);
  car.physics.heading = heading;
  car.physics.speed = speedKmh / 3.6;
  car.physics.speedKmh = speedKmh;
  car.physics.charge = charge;
  car.physics.drifting = Math.abs(heading) > 0.2 && speedKmh > 55;
  car.lapTracker.reset(s);
  car.lapTracker.lap = lap;
  car.lapTracker.currentLapStart = 0;
  car.finished = false;
  car.model.position.copy(car.physics.worldPosition());
  car.model.rotation.set(0, car.physics.worldYaw(), car.physics.bank());
}

/** Sync a car model's transform from its physics (used after placing). */
function syncModel(car) {
  car.model.position.copy(car.physics.worldPosition());
  car.model.rotation.set(0, car.physics.worldYaw(), car.physics.bank());
}

/** Apply shot N to the live game context. Returns the frozen camera pose. */
export function applyShotMode(shot, ctx) {
  const { path, cars, race, hud, chase, fx, billboard } = ctx;
  const L = path.length;
  const byId = (id) => cars.find((c) => c.spec.id === id);
  const player = byId('kaze');
  const hotaru = byId('hotaru');
  const raijin = byId('raijin');
  const mame = byId('mame');
  race.state = 'racing';
  race.time = 0;

  if (shot === 1) {
    // COVER: KAZE R mid-drift on the Scramble Hairpin, HOTARU alongside.
    // ONE-RACE TIMELINE (all four shots): lap 1 = 61.8, lap 2 = 60.4,
    // lap 3 = 59.3, total 181.5. This shot sits 24% into lap 2, so its
    // elapsed is lap1 + 0.24 * lap2 = 76.3 and its BEST is lap 1 alone.
    const hairS = 0.24 * L;
    placeCar(ctx, player, hairS, -2.4, -0.55, 164, 0.85, 2);
    placeCar(ctx, hotaru, hairS - 2, 1.9, -0.42, 151, 0.7, 2);
    placeCar(ctx, raijin, hairS - 26, 2.2, -0.1, 158, 0.3, 2);
    placeCar(ctx, mame, hairS - 44, -3.0, 0.05, 142, 0.2, 2);
    seedSkids(ctx, player, hairS - 46, hairS + 2);
    seedSkids(ctx, hotaru, hairS - 40, hairS - 2);
    seedSmoke(ctx, hairS - 40, hairS + 2, -2.4, 40);
    for (const c of cars) seedTrail(ctx, c);
    race.time = 76.3;
    hud.hideCount();
    hud.setStatic({
      pos: 2, lap: 2, raceTime: 76.3, bestLap: 61.8, gap: 0.8,
      section: 'Scramble Hairpin', speedKmh: 164, charge: 0.85, boosting: false,
    });
    updateBillboard(billboard, 2, 2, 3);
    chase.snap(player.physics.worldPosition(), player.physics.worldYaw());
    return { frozen: true };
  }

  if (shot === 2) {
    // START GRID: all four cars under the gantry, 3 of 5 lights, big "2".
    const grid = [
      [player, 16, -3.1],
      [raijin, 16, 3.1],
      [hotaru, 7, -3.1],
      [mame, 7, 3.1],
    ];
    for (const [car, s, d] of grid) {
      placeCar(ctx, car, s, d, 0, 0, 0, 1);
      const w = wheelPoints(car);
      for (let i = 0; i < 6; i++) fx.smoke.spawn(w.left, 0xffffff, 1.2);
      for (let i = 0; i < 6; i++) fx.smoke.spawn(w.right, 0xffffff, 1.2);
    }
    race.state = 'countdown';
    hud.setLights(3);
    hud.setCount(2);
    hud.setStatic({
      pos: 4, lap: 1, raceTime: 0, bestLap: null, gap: 0,
      section: 'Neon Canyon', speedKmh: 0, charge: 0, boosting: false,
    });
    updateBillboard(billboard, 4, 1, 3);
    // Camera on the track centreline's far side (lateral +9), pulled back
    // and up: from the left the bridge pillar beside the start straight
    // hides the sign's left half, and each step toward the centre hid more
    // of it — so the lens goes the other way, clear of the pillar, and the
    // full SHIBUYA DRIFT sign reads with all five gantry lights.
    const f = path.frameAt(-2);
    const camPos = {
      x: f.point.x + f.normal.x * 9,
      y: f.point.y + 4.5,
      z: f.point.z + f.normal.z * 9,
    };
    const look = path.pointAt(18);
    return { frozen: true, camera: { pos: camPos, look: { x: look.x, y: look.y + 2, z: look.z } } };
  }

  if (shot === 3) {
    // OVERPASS: the field bunched on the bridge, the canyon straight below.
    const bridgeS = 0.552 * L;
    placeCar(ctx, player, bridgeS + 10, -1.8, 0.02, 148, 0.4, 2);
    placeCar(ctx, hotaru, bridgeS + 4, 1.4, -0.04, 152, 0.55, 2);
    placeCar(ctx, raijin, bridgeS - 3, -0.6, 0.05, 146, 0.3, 2);
    placeCar(ctx, mame, bridgeS - 10, 2.4, -0.02, 139, 0.2, 2);
    for (const c of cars) seedTrail(ctx, c);
    race.time = 95.0;
    hud.setStatic({
      pos: 3, lap: 2, raceTime: 95.0, bestLap: 61.8, gap: 1.2,
      section: 'Overpass', speedKmh: 148, charge: 0.4, boosting: false,
    });
    updateBillboard(billboard, 3, 2, 3);
    // Camera past the pack, looking back along the bridge: the bunched field
    // in the mid-ground, the crossing and the canyon straight below behind it.
    const f = path.frameAt(bridgeS + 22);
    const camPos = {
      x: f.point.x + f.normal.x * 6.5,
      y: f.point.y + 3.2,
      z: f.point.z + f.normal.z * 6.5,
    };
    const look = path.pointAt(bridgeS - 2);
    return { frozen: true, camera: { pos: camPos, look: { x: look.x, y: look.y + 1, z: look.z } } };
  }

  // Shot 4: FINISH — approaching the checkered arch, confetti, big 1ST, table.
  // The player sits just before the arch so the gantry and the confetti above
  // it stay in frame; the results table does the shouting, not a banner.
  const archS = 30;
  placeCar(ctx, player, archS - 8, 0.5, 0.02, 121, 0, 3);
  placeCar(ctx, hotaru, archS - 17, -2.2, 0.05, 118, 0, 3);
  placeCar(ctx, raijin, archS - 24, 2.4, -0.03, 116, 0, 3);
  placeCar(ctx, mame, archS - 32, -1.0, 0.02, 112, 0, 3);
  for (const c of cars) seedTrail(ctx, c);
  const archPoint = path.pointAt(archS);
  fx.confetti.launch({ x: archPoint.x, y: archPoint.y + 4, z: archPoint.z });
  race.time = 181.5;
  race.state = 'finished';
  hud.hideCount();
  hud.setStatic({
    pos: 1, lap: 3, raceTime: 181.5, bestLap: 59.3, gap: 0,
    section: 'Neon Canyon', speedKmh: 121, charge: 0, boosting: false,
  });
  updateBillboard(billboard, 1, 3, 3);
  const results = [
    { pos: 1, name: 'KAZE R', spec: player.spec, total: 181.5, gap: null, bestLap: 59.3 },
    { pos: 2, name: 'HOTARU', spec: hotaru.spec, total: 182.3, gap: null, bestLap: 59.9 },
    { pos: 3, name: 'RAIJIN GT', spec: raijin.spec, total: 182.9, gap: null, bestLap: 60.4 },
    { pos: 4, name: 'MAME-BOX', spec: mame.spec, total: 183.4, gap: null, bestLap: 61.1 },
  ];
  renderResults(results, 'KAZE R');
  hud.hideDriving();
  // Fixed side camera, back at the proven wide pose (the closer pose put
  // a trackside building between the lens and the gantry): the player
  // mid-frame with the arch and confetti behind it, clear of the results
  // panel on the right. Aimed a touch higher than before so the checkered
  // arch panel and the SHIBUYA DRIFT sign both read.
  const f = path.frameAt(archS - 18);
  const camPos = {
    x: f.point.x + f.normal.x * 9,
    y: f.point.y + 3.4,
    z: f.point.z + f.normal.z * 9,
  };
  const look = path.pointAt(archS + 2);
  return { frozen: true, camera: { pos: camPos, look: { x: look.x, y: look.y + 2, z: look.z } } };
}

/** The shot number from the URL (?shot=1..4), or 0 for normal play. */
export function shotFromUrl() {
  const n = Number(new URLSearchParams(window.location.search).get('shot'));
  return n >= 1 && n <= 4 ? n : 0;
}

export { formatTime, sectionAt };
