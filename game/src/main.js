// SHIBUYA DRIFT — boot, game loop and wiring.
// Builds the scene (track, city, four cars), runs the race state machine
// (menu -> countdown -> racing -> finished), and feeds the HUD, camera and
// effects every frame. Shot mode (?shot=1..4) freezes a scripted moment
// instead of playing. v3 adds the three-track registry (SCRAMBLE X,
// LOOPLINE SPIRAL, YOKOCHO KNOT), the Green-Light Apex brake zones, the
// slipstream tow ribbon, the timing tower, the gantry start and the
// Shibuya Night Cup — all wired here, all reading car state or scaling
// top speed, never steering.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { createTrackPath, sectionAt } from './track/trackPath.js';
import { trackDef } from './track/trackRegistry.js';
import { buildTrackMesh } from './track/trackMesh.js';
import { buildCity, updateBillboard } from './track/cityScenery.js';
import { LapTracker, gridS } from './track/checkpoints.js';
import { CAR_SPECS, PLAYER_DEFAULT } from './cars/carSpecs.js';
import { buildCarModel } from './cars/carModels.js';
import { DriftPhysics } from './cars/carPhysics.js';
import { AiDriver } from './ai/aiDriver.js';
import { RaceManager } from './race/raceManager.js';
import { GreenLightApex, APEX_TOW_TOP } from './race/greenLightApex.js';
import { buildApexSignals, updateApexSignals } from './race/apexSignals.js';
import { surfaceAt } from './race/surfaceGrip.js';
import { SlipstreamTow } from './race/slipstreamTow.js';
import { NightCup } from './race/nightCup.js';
import {
  findGantryLamps,
  setGantryPhase,
  gantryPhaseFor,
  updateBillboardCountdown,
} from './race/startSequence.js';
import { ChaseCamera } from './camera/chaseCamera.js';
import { TireSmoke } from './fx/tireSmoke.js';
import { SkidMarks } from './fx/skidMarks.js';
import { LightTrail } from './fx/lightTrails.js';
import { Sparks, Confetti } from './fx/sparks.js';
import { SpeedLines } from './fx/speedLines.js';
import { Hud } from './ui/hud.js';
import { Minimap } from './ui/minimap.js';
import { TimingTower } from './ui/timingTower.js';
import { Menus } from './ui/menus.js';
import { renderResults, hideResults } from './ui/results.js';
import { SynthAudio } from './audio/synthAudio.js';
import { applyShotMode, shotFromUrl } from './shotMode.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.3;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(CONFIG.fogColor, CONFIG.fogNear, CONFIG.fogFar);
const camera = new THREE.PerspectiveCamera(CONFIG.fovBase, window.innerWidth / window.innerHeight, 0.1, 1200);

// Lights: a dim blue hemisphere, a cool moon directional, and three neon
// point lights at the places the screenshots linger on.
scene.add(new THREE.HemisphereLight(0xa89fff, 0x2a1c44, 1.5));
const moon = new THREE.DirectionalLight(0x9db4ff, 1.7);
moon.position.set(200, 300, 120);
scene.add(moon);
for (const [x, y, z, color] of [
  [30, 10, 58, 0xff2e88],
  [315, 8, 0, 0x7df9ff],
  [-195, 20, -165, 0xff5a3c],
]) {
  const pl = new THREE.PointLight(color, 900, 120, 1.8);
  pl.position.set(x, y, z);
  scene.add(pl);
}

// World: the active track (SCRAMBLE X first), rebuilt when the player
// picks another circuit or the cup advances.
let def = trackDef('scramble');
let path = createTrackPath(def);
let billboard = null;
let apex = null;
let apexSignalsObj = null;
let gantryLamps = [];
let minimap = null;

function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function buildWorld() {
  for (const name of ['TrackMesh', 'CityScenery', 'ApexSignals']) {
    const g = scene.getObjectByName(name);
    if (g) {
      scene.remove(g);
      disposeGroup(g);
    }
  }
  buildTrackMesh(path, scene, def);
  ({ billboard } = buildCity(path, scene, def));
  apex = new GreenLightApex(path, def);
  apexSignalsObj = buildApexSignals(path, def, scene);
  gantryLamps = findGantryLamps(scene);
  if (minimap) {
    minimap = new Minimap(path);
    minimap.setTrackName(def.name);
  }
}

buildWorld();

// Cars.
const cars = [];
const gridSlots = [
  { spec: 'kaze', row: 0, d: -3.1 },
  { spec: 'raijin', row: 0, d: 3.1 },
  { spec: 'mame', row: 1, d: -3.1 },
  { spec: 'hotaru', row: 1, d: 3.1 },
];
for (const slot of gridSlots) {
  const spec = CAR_SPECS.find((c) => c.id === slot.spec);
  const model = buildCarModel(spec);
  scene.add(model);
  const physics = new DriftPhysics(spec, path);
  const lapTracker = new LapTracker(path.length);
  const isPlayer = spec.id === PLAYER_DEFAULT;
  const car = {
    spec,
    name: spec.name,
    model,
    physics,
    lapTracker,
    isPlayer,
    driver: isPlayer ? null : new AiDriver(spec, slot.row * 0.4 + (slot.d > 0 ? 0.17 : 0.05)),
    finished: false,
    finishTime: null,
    apexTow: 0,
    braking: false,
  };
  physics.reset(gridS(path.length, slot.row, slot.d), slot.d);
  lapTracker.reset(physics.s);
  model.position.copy(physics.worldPosition());
  model.rotation.y = physics.worldYaw();
  cars.push(car);
}
const player0 = cars.find((c) => c.isPlayer);
let player = player0;

// Race, HUD, camera, effects.
const race = new RaceManager(path, cars);
const hud = new Hud();
minimap = new Minimap(path);
minimap.setTrackName(def.name);
const tower = new TimingTower();
const tow = new SlipstreamTow(scene);
const cup = new NightCup();
const chase = new ChaseCamera(camera);
const input = new Input();
const audio = new SynthAudio();
const smoke = new TireSmoke(scene);
const skids = new SkidMarks(scene);
const sparks = new Sparks(scene);
const confetti = new Confetti(scene);
const speedLines = new SpeedLines();
const trails = {};
for (const car of cars) trails[car.spec.id] = new LightTrail(scene, car.spec.trail);
const fx = { smoke, skids, trails, sparks, confetti };

// Game state.
let state = 'menu';
let prevState = 'racing';
let frozen = false;
let frozenCamera = null;
let slowmo = 0;
let billboardT = 0;
let frame = 0;
let lastCountShown = null;

/** Switch the active circuit: rebuild the world, re-point every car and
 *  the race at the new spline, and park the field back on the grid. */
function loadTrack(trackId) {
  def = trackDef(trackId);
  path = createTrackPath(def);
  buildWorld();
  for (const car of cars) {
    car.physics.path = path;
    car.lapTracker.length = path.length;
    car.apexTow = 0;
  }
  race.setTrack(path);
  tow.clear();
  placeOnGrid();
}

/** The next race after the results screen: cup advances a round, a single
 *  race just restarts on the same track. */
function nextRace() {
  if (cup.active && !cup.done) {
    const next = cup.nextTrack();
    if (next) loadTrack(next);
  }
  startRace();
}

const menus = new Menus(
  (carId, trackId, cupMode) => {
    // The player picks a car on the title screen; the AI takes the rest.
    if (carId && carId !== player.spec.id) {
      const chosen = cars.find((c) => c.spec.id === carId);
      if (chosen) {
        player.isPlayer = false;
        player.driver = new AiDriver(player.spec, 0.05);
        chosen.isPlayer = true;
        chosen.driver = null;
        player = chosen;
        race.player = chosen;
      }
    }
    if (cupMode) {
      cup.start();
      loadTrack(cup.currentTrack());
    } else {
      cup.active = false;
      if (trackId && trackId !== def.id) loadTrack(trackId);
    }
    audio.start();
    startRace();
  },
  () => {
    state = prevState;
  },
  () => {
    state = 'menu';
    placeOnGrid();
    menus.renderTitle();
  },
);

function placeOnGrid() {
  for (const car of cars) {
    const slot = gridSlots.find((g) => g.spec === car.spec.id);
    car.physics.reset(gridS(path.length, slot.row, slot.d), slot.d);
    car.lapTracker.reset(car.physics.s);
    car.finished = false;
    car.finishTime = null;
    car.apexTow = 0;
    car.model.position.copy(car.physics.worldPosition());
    car.model.rotation.set(0, car.physics.worldYaw(), 0);
    trails[car.spec.id].clear();
  }
  skids.clearAll();
  tow.clear();
  if (apex) apex.reset();
  hud.hideCount();
  hud.hideGridCards();
}

function startRace() {
  hideResults();
  hud.showDriving();
  tower.show();
  placeOnGrid();
  race.startCountdown();
  state = 'countdown';
  hud.setLights(0);
  hud.setCount('');
  hud.showGridCards(cars);
  setGantryPhase(gantryLamps, 'red');
  updateBillboardCountdown(billboard, '3', def.name);
  lastCountShown = null;
}

function draftMultiplier(car) {
  const myProgress = car.lapTracker.progress(car.physics.s);
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.lapTracker.progress(other.physics.s) - myProgress;
    if (gap > 0 && gap < CONFIG.draftRange) return 1 + CONFIG.draftTopBonus;
  }
  return 1;
}

/** Top-speed multiplier for a car: draft, surface, tow ribbon, apex tow. */
function speedMultiplier(car, inTow) {
  let m = draftMultiplier(car);
  m *= surfaceAt(def, car.physics.s, path.length).top;
  if (inTow) m *= 1.05;
  if (car.apexTow > 0) m *= APEX_TOW_TOP;
  return m;
}

function rearWheelWorld(car) {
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

function tailWorld(car) {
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

/** Smoke tint by drift charge: pale blue -> pink -> green as it fills. */
function smokeTint(charge) {
  if (charge < 0.33) return 0xcfd4ff;
  if (charge < 0.66) return 0xff5c9d;
  return 0x39ffa0;
}

function handleEvents(events) {
  for (const e of events) {
    if (e.type === 'light') {
      hud.setLights(e.n);
      audio.beep(false);
    } else if (e.type === 'count') {
      hud.setCount(e.n);
      audio.beep(false);
    } else if (e.type === 'go') {
      state = 'racing';
      hud.hideCount();
      hud.hideGridCards();
      hud.showBanner('GO!');
      audio.beep(true);
      setGantryPhase(gantryLamps, 'green');
      updateBillboardCountdown(billboard, 'GO!', def.name);
      if (input.throttle > 0) {
        player.physics.boostTimer = 0.9;
        hud.showToast('PERFECT LAUNCH!');
        const w = rearWheelWorld(player);
        sparks.burst(w.left, 30);
        sparks.burst(w.right, 30);
      }
    } else if (e.type === 'lap' && e.car.isPlayer) {
      if (e.lap <= CONFIG.laps) hud.showBanner(`LAP ${e.lap}/${CONFIG.laps}`);
    } else if (e.type === 'finalLap') {
      hud.showBanner('FINAL LAP', 'One more loop — make it count');
    } else if (e.type === 'finish' && e.car.isPlayer) {
      slowmo = 1.5;
      const arch = path.pointAt(30);
      confetti.launch({ x: arch.x, y: arch.y + 4, z: arch.z });
      hud.showBanner('FINISH!');
    } else if (e.type === 'results') {
      state = 'finished';
      e.results.trackName = def.name;
      if (cup.active) {
        cup.score(e.results);
        const btn = renderResults(e.results, player.name, cup.cupBlock(e.results));
        hud.hideDriving();
        btn.addEventListener('click', () => nextRace());
      } else {
        const btn = renderResults(e.results, player.name);
        hud.hideDriving();
        btn.addEventListener('click', () => startRace());
      }
    }
  }
}

function update(dt) {
  frame++;
  if (state === 'menu') {
    // Attract camera: slow orbit over the whole loop, cars parked on the grid.
    const t = performance.now() * 0.00004;
    const cx = 10 + Math.cos(t) * 250;
    const cz = -25 + Math.sin(t) * 190;
    camera.position.set(cx, 130, cz);
    camera.lookAt(10, 0, -25);
    if (camera.fov !== 55) {
      camera.fov = 55;
      camera.updateProjectionMatrix();
    }
    return;
  }
  if (state === 'paused') return;
  if (state === 'finished') {
    // The race is over: the scene holds still behind the results table.
    smoke.update(dt);
    sparks.update(dt);
    confetti.update(dt);
    return;
  }

  const events = race.update(dt);
  handleEvents(events);

  // Countdown dressing: gantry phase and the building screen follow the clock.
  if (state === 'countdown') {
    setGantryPhase(gantryLamps, gantryPhaseFor(race.countdownT, CONFIG.countNumbers, CONFIG.lightInterval));
    const shown = race.countNumber;
    if (shown !== lastCountShown) {
      lastCountShown = shown;
      if (shown !== null && shown !== undefined) {
        updateBillboardCountdown(billboard, String(shown), def.name);
      }
    }
  }

  // Player.
  const pBoostBefore = player.physics.boostTimer > 0;
  const playerInTow = state === 'racing' ? tow.update(player, cars, path) : false;
  if (state === 'racing') {
    player.physics.update(dt, input.driveInput(), speedMultiplier(player, playerInTow));
    if (!pBoostBefore && player.physics.boostTimer > 0) audio.boost();
    player.braking = input.brake || input.handbrake;
    // Green-Light Apex: brake by the first board, clip a green apex.
    const callout = apex.update(player.physics, player, player.braking, race.time);
    if (callout) {
      if (callout.green) hud.showBanner(callout.text, 'Exit tow + Spark bonus');
      else hud.showToast(callout.text);
    }
    apex.tickTow(player, dt);
    updateApexSignals(apexSignalsObj, apex);
  }
  if (input.resetPressed && state === 'racing') {
    player.physics.reset(player.physics.s, 0);
    player.physics.speed = 0;
    player.physics.heading = 0;
    chase.snap(player.physics.worldPosition(), player.physics.worldYaw());
  }

  // AI.
  for (const car of cars) {
    if (car.isPlayer) continue;
    if (state === 'racing') {
      const aiInput = car.driver.drive(dt, car.physics, path, race);
      car.physics.update(dt, aiInput, speedMultiplier(car, false));
      car.braking = aiInput.brake || aiInput.handbrake;
      apex.tickTow(car, dt);
    }
  }

  // Models follow physics; wheels spin with speed; brake lights flare.
  for (const car of cars) {
    car.model.position.copy(car.physics.worldPosition());
    car.model.rotation.set(0, car.physics.worldYaw(), car.physics.camber() + car.physics.heading * 0.12);
    const spin = car.physics.speed * dt * 2.2;
    for (const w of car.model.userData.wheels) w.rotation.x += spin;
    const tailMat = car.model.userData.tailMat;
    if (tailMat) {
      tailMat.emissiveIntensity = car.braking ? 5.5 : car.model.userData.tailBase || 2.2;
    }
  }

  // Effects per car.
  for (const car of cars) {
    const phys = car.physics;
    if (phys.drifting && state === 'racing' && frame % 2 === 0) {
      const w = rearWheelWorld(car);
      const tint = smokeTint(phys.charge);
      smoke.spawn(w.left, tint, 1);
      smoke.spawn(w.right, tint, 1);
      skids.add(car.spec.id, w.left, w.right, car.spec.trail);
    } else if (!phys.drifting) {
      skids.clearCar(car.spec.id);
    }
    if (phys.speed > 3) {
      // Push a trail point only after ~0.9 m of travel, so the ribbon
      // covers a fixed distance behind the car instead of a fixed time.
      const t = tailWorld(car);
      const last = car._lastTail;
      const dx = last ? t.left.x - last.x : 99;
      const dz = last ? t.left.z - last.z : 99;
      if (!last || dx * dx + dz * dz > 0.81) {
        trails[car.spec.id].push(t.left, t.right);
        car._lastTail = { x: t.left.x, z: t.left.z };
      }
    }
    // The tow brightens the follower's own trail.
    if (car.isPlayer) trails[car.spec.id].setBright(playerInTow ? 2.2 : 1);
    if (phys.wallHit) {
      const p = phys.worldPosition();
      const side = Math.sign(phys.d) || 1;
      sparks.burst({ x: p.x + side * 1.2, y: p.y + 0.4, z: p.z }, 42);
      if (car.isPlayer) {
        chase.addShake(0.8);
        hud.showToast('WALL! CHARGE LOST');
      }
    }
  }
  smoke.update(dt);
  sparks.update(dt);
  confetti.update(dt);

  // Camera, HUD, minimap, audio.
  const pp = player.physics;
  chase.update(dt, pp.worldPosition(), pp.worldYaw(), pp.speedKmh, pp.boostTimer > 0, pp.drifting, pp.slipAngle);
  speedLines.set(pp.speedKmh, pp.boostTimer > 0);
  audio.setEngine(pp.speedKmh, input.throttle);
  audio.setSkid(pp.drifting);
  const order = race.positions();
  const me = order.find((o) => o.car.isPlayer);
  const surface = surfaceAt(def, pp.s, path.length);
  hud.update({
    pos: me.pos,
    lap: player.lapTracker.lap,
    raceTime: race.time,
    bestLap: player.lapTracker.bestLap(),
    gap: me.gap,
    section: sectionAt(player.physics.s / path.length, path.sections).name,
    speedKmh: pp.speedKmh,
    charge: pp.charge,
    boosting: pp.boostTimer > 0,
    tow: playerInTow,
    surface: surface.label,
    grip: surface.top,
  });
  tower.update(order, playerInTow);
  hud.tick(dt);
  minimap.draw(cars);
  billboardT += dt;
  if (billboardT > 0.5) {
    billboardT = 0;
    if (state === 'racing') updateBillboard(billboard, me.pos, Math.min(player.lapTracker.lap, CONFIG.laps), CONFIG.laps);
  }
}

// Pause on Esc.
function pollPause() {
  if (input.pausePressed && (state === 'racing' || state === 'countdown')) {
    prevState = state;
    state = 'paused';
    menus.showPause();
  }
}

// Shot mode: freeze a scripted moment instead of playing.
const shot = shotFromUrl();
if (shot > 0) {
  menus.hide();
  const ctx = {
    cars, race, hud, chase, fx, scene, camera,
    tower, tow, cup,
    loadTrack, placeOnGrid, startRace,
    // Live getters: loadTrack() re-points these, so shot mode must read
    // them fresh instead of holding the boot-time values.
    get path() { return path; },
    get def() { return def; },
    get billboard() { return billboard; },
    get apex() { return apex; },
    get apexSignals() { return apexSignalsObj; },
    get minimap() { return minimap; },
    get gantryLamps() { return gantryLamps; },
  };
  const result = applyShotMode(shot, ctx);
  frozen = true;
  if (result.camera) frozenCamera = result.camera;
  minimap.draw(cars);
  tower.update(race.positions());
  // One extra render so the first frame is the shot, then freeze.
  if (frozenCamera) {
    camera.position.set(frozenCamera.pos.x, frozenCamera.pos.y, frozenCamera.pos.z);
    camera.lookAt(frozenCamera.look.x, frozenCamera.look.y, frozenCamera.look.z);
  }
  renderer.render(scene, camera);
}

// Debug hook for automated playtests: frame count, state, race clock,
// player speed and position (read-only; the game never reads it back).
window.__game = {
  get frame() {
    return frame;
  },
  get state() {
    return state;
  },
  get raceTime() {
    return race.time;
  },
  get countdownT() {
    return race.countdownT;
  },
  get speedKmh() {
    return player.physics.speedKmh;
  },
  get lap() {
    return player.lapTracker.lap;
  },
  get pos() {
    return race.positions().find((o) => o.car.isPlayer).pos;
  },
  get track() {
    return def.id;
  },
  get trackName() {
    return def.name;
  },
  get inTow() {
    return tow.inTow;
  },
  get apexState() {
    return apex ? apex.zones.map((z) => `${z.name}:${z.state}${z.apexGreen ? ':green' : ''}`) : [];
  },
  get surface() {
    return surfaceAt(def, player.physics.s, path.length).label;
  },
  get cupRound() {
    return cup.round;
  },
  get charge() {
    return player.physics.charge;
  },
};

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  input.poll();
  pollPause();
  if (frozen) {
    if (frozenCamera) {
      camera.position.set(frozenCamera.pos.x, frozenCamera.pos.y, frozenCamera.pos.z);
      camera.lookAt(frozenCamera.look.x, frozenCamera.look.y, frozenCamera.look.z);
    }
    renderer.render(scene, camera);
    return;
  }
  let dt = Math.min(clock.getDelta(), 0.05);
  if (slowmo > 0) {
    slowmo -= dt;
    dt *= 0.35;
  }
  update(dt);
  renderer.render(scene, camera);
}
loop();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
