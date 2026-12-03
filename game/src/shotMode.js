// SHIBUYA DRIFT — shot mode: drives the real game to four exact moments
// for the screenshots (?shot=1..4), with a fixed seed and scripted states.
// The scenes are built from the game's own physics state, HUD and FX —
// nothing is composited or borrowed. After setup the game freezes so the
// frame is identical every time it is captured.
// ONE-RACE TIMELINE (the three SCRAMBLE X shots): lap 1 = 61.8, lap 2 =
// 60.4, lap 3 = 59.3, total 181.5. Shot 2 sits at 0:00.0 (lap 1), shot 1
// at 76.3 (24% into lap 2), shot 4 at 181.5 (lap 3 done) — strictly
// increasing. Shot 3 is on YOKOCHO KNOT, a different track, and its HUD
// names the track so it cannot be mistaken for an inconsistency.
import { CONFIG } from './config.js';
import { sectionAt } from './track/trackPath.js';
import { formatTime } from './track/checkpoints.js';
import { renderResults } from './ui/results.js';
import { updateBillboard } from './track/cityScenery.js';
import { updateBillboardCountdown, setGantryPhase } from './race/startSequence.js';
import { updateApexSignals } from './race/apexSignals.js';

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
      car.spec.trail,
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
function seedSmoke(ctx, fromS, toS, d, n = 26, tint = 0xff5c9d) {
  for (let i = 0; i < n; i++) {
    const s = fromS + ((toS - fromS) * i) / n;
    const p = trackPoint(ctx.path, s, d, 0.3);
    ctx.fx.smoke.spawn(p, tint, 1.8);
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
  car.model.rotation.set(0, car.physics.worldYaw(), car.physics.camber());
}

/** Apply shot N to the live game context. Returns the frozen camera pose. */
export function applyShotMode(shot, ctx) {
  const byId = (id) => ctx.cars.find((c) => c.spec.id === id);
  const player = byId('kaze');
  const hotaru = byId('hotaru');
  const raijin = byId('raijin');
  const mame = byId('mame');

  if (shot === 1) {
    // COVER: SCRAMBLE X, Lap 2/3 — KAZE R mid-drift on the crosswalk
    // stripes of the Scramble Hairpin, HOTARU just ahead in the tow
    // ribbon, RAIJIN alongside, Spark meter glowing.
    ctx.loadTrack('scramble');
    const { path, race, hud, chase, fx, billboard } = ctx;
    const L = path.length;
    const hairS = 0.24 * L;
    placeCar(ctx, player, hairS, -2.4, -0.55, 186, 0.85, 2);
    placeCar(ctx, hotaru, hairS + 12, 1.9, -0.42, 178, 0.7, 2);
    placeCar(ctx, raijin, hairS - 6, 2.2, -0.1, 182, 0.3, 2);
    placeCar(ctx, mame, hairS - 44, -3.0, 0.05, 172, 0.2, 2);
    seedSkids(ctx, player, hairS - 46, hairS + 2);
    seedSkids(ctx, hotaru, hairS - 40, hairS + 12);
    seedSmoke(ctx, hairS - 40, hairS + 2, -2.4, 40, 0xff5c9d);
    for (const c of ctx.cars) seedTrail(ctx, c);
    // The tow ribbon, live: the player sits in HOTARU's wake.
    ctx.tow.update(player, ctx.cars, path);
    fx.trails[player.spec.id].setBright(2.2);
    race.state = 'racing';
    race.time = 76.3;
    hud.hideCount();
    hud.hideGridCards();
    hud.setStatic({
      pos: 2, lap: 2, raceTime: 76.3, bestLap: 61.8, gap: 0.21,
      section: 'Scramble Hairpin', surface: 'CROSSWALK PAINT', grip: 0.97, speedKmh: 186, charge: 0.85, boosting: false,
    });
    updateBillboard(billboard, 2, 2, 3);
    chase.snap(player.physics.worldPosition(), player.physics.worldYaw());
    return { frozen: true };
  }

  if (shot === 2) {
    // START GRID: SCRAMBLE X, 0:00.0 — all four cars side by side under
    // the gantry, building screen on "1", gantry on yellow, one stat card
    // per car along the bottom. All five countdown lights are on: in
    // live play the lights fill (5 x 0.55 s) before the numbers start,
    // so at "1" every lamp is lit — three lit would never occur then.
    ctx.loadTrack('scramble');
    const { path, race, hud, fx, billboard } = ctx;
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
    hud.setLights(5);
    hud.setCount(1);
    hud.showGridCards(ctx.cars);
    setGantryPhase(ctx.gantryLamps, 'yellow');
    hud.setStatic({
      pos: 4, lap: 1, raceTime: 0, bestLap: null, gap: 0,
      section: 'Neon Canyon', surface: 'ASPHALT', grip: 1, speedKmh: 0, charge: 0, boosting: false,
    });
    updateBillboard(billboard, 4, 1, 3);
    updateBillboardCountdown(billboard, '1', 'SCRAMBLE X');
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
    // GREEN APEX: YOKOCHO KNOT, Lap 1/3 — the player is right AT the
    // Plate Hairpin apex, having braked early: the apex post is green,
    // the +25% Spark bonus is earned, brake lights still on, lanterns
    // overhead. The callout may only claim the bonus at the apex, so
    // the car sits on it, not 30 m short of it.
    ctx.loadTrack('yokocho');
    const { path, race, hud, fx, billboard } = ctx;
    const L = path.length;
    const apexS = 0.32 * L;
    // On the apex itself, slowed by the early braking (92 km/h 30 m
    // out, 64 at the post); the charge already holds the +25% bonus
    // the green clip paid (0.60 + 0.25).
    placeCar(ctx, player, apexS, -1.6, -0.3, 64, 0.85, 1);
    placeCar(ctx, hotaru, apexS + 14, 1.4, -0.2, 88, 0.4, 1);
    placeCar(ctx, raijin, apexS - 75, 2.0, 0.05, 84, 0.3, 1);
    placeCar(ctx, mame, apexS - 92, -2.6, 0.02, 80, 0.2, 1);
    // Brake lights on: flare every car's tail-light bar.
    for (const c of ctx.cars) {
      const tm = c.model.userData.tailMat;
      if (tm) tm.emissiveIntensity = 5.5;
    }
    // The apex state the camera catches: braked by the first board and
    // the green clip already made, so the post burns green and the
    // boards behind stay lit red.
    const zone = ctx.apex.zones[0];
    if (zone) {
      zone.state = 'done';
      zone.apexGreen = true;
      zone.lit = true;
    }
    updateApexSignals(ctx.apexSignals, ctx.apex);
    seedSkids(ctx, player, apexS - 68, apexS);
    for (const c of ctx.cars) seedTrail(ctx, c);
    race.state = 'racing';
    race.time = 19.9;
    hud.hideCount();
    hud.hideGridCards();
    hud.showCallout('EARLY BRAKE → GREEN APEX · SPARK +25%');
    hud.setStatic({
      pos: 2, lap: 1, raceTime: 19.9, bestLap: null, gap: 0.42,
      section: 'Plate Hairpin', surface: 'STEEL PLATES', grip: 0.94, speedKmh: 64, charge: 0.85, boosting: false,
    });
    updateBillboard(billboard, 2, 1, 3);
    // Camera just behind and above the player, near the centreline so no
    // lamp post blocks the lens: the player on the apex mid-frame, the
    // green apex post just beyond it, the last signal board ahead on the
    // right edge, the lantern strings overhead. The lens sits 20 m back
    // so the car still reads large at the apex.
    const cf = path.frameAt(apexS - 20);
    const camPos = {
      x: cf.point.x + cf.normal.x * 2,
      y: cf.point.y + 4.5,
      z: cf.point.z + cf.normal.z * 2,
    };
    const look = path.pointAt(apexS + 3);
    return { frozen: true, camera: { pos: camPos, look: { x: look.x, y: look.y + 1.5, z: look.z } } };
  }

  // Shot 4: FINISH — SCRAMBLE X, after Lap 3/3. The player crosses the
  // checkered neon finish gate with HOTARU a nose behind; the results
  // panel (off the road) shows 1st by 0.08s, final times, best lap and
  // the Night Cup points table after round 1.
  ctx.loadTrack('scramble');
  const { path, race, hud, fx, billboard } = ctx;
  const archS = 30;
  placeCar(ctx, player, archS - 8, 0.5, 0.02, 121, 0, 3);
  placeCar(ctx, hotaru, archS - 13, 2.4, 0.05, 118, 0, 3);
  placeCar(ctx, raijin, archS - 24, 2.4, -0.03, 116, 0, 3);
  placeCar(ctx, mame, archS - 32, -1.0, 0.02, 112, 0, 3);
  for (const c of ctx.cars) seedTrail(ctx, c);
  const archPoint = path.pointAt(archS);
  fx.confetti.launch({ x: archPoint.x, y: archPoint.y + 4, z: archPoint.z });
  race.time = 181.5;
  race.state = 'finished';
  hud.hideCount();
  hud.hideGridCards();
  hud.setStatic({
    pos: 1, lap: 3, raceTime: 181.5, bestLap: 59.3, gap: 0,
    section: 'Neon Canyon', surface: 'ASPHALT', grip: 1, speedKmh: 121, charge: 0, boosting: false,
  });
  updateBillboard(billboard, 1, 3, 3);
  const results = [
    { pos: 1, name: 'KAZE R', spec: player.spec, total: 181.5, gap: null, bestLap: 59.3 },
    { pos: 2, name: 'HOTARU', spec: hotaru.spec, total: 181.58, gap: null, bestLap: 59.9 },
    { pos: 3, name: 'RAIJIN GT', spec: raijin.spec, total: 182.9, gap: null, bestLap: 60.4 },
    { pos: 4, name: 'MAME-BOX', spec: mame.spec, total: 183.4, gap: null, bestLap: 61.1 },
  ];
  results.trackName = 'SCRAMBLE X';
  const cupBlock = {
    rows: [
      { name: 'KAZE R', spec: player.spec, points: 25 },
      { name: 'HOTARU', spec: hotaru.spec, points: 18 },
      { name: 'RAIJIN GT', spec: raijin.spec, points: 15 },
      { name: 'MAME-BOX', spec: mame.spec, points: 12 },
    ],
    round: 1,
    total: 3,
  };
  renderResults(results, 'KAZE R', cupBlock);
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
