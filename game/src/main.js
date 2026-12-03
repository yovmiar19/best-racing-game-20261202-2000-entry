// SHIBUYA DRIFT — boot, game loop and wiring.
// Builds the scene (track, city, four cars), runs the race state machine
// (menu -> countdown -> racing -> finished), and feeds the HUD, camera and
// effects every frame. Shot mode (?shot=1..4) freezes a scripted moment
// instead of playing.
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Input } from './input.js';
import { createTrackPath, sectionAt } from './track/trackPath.js';
import { buildTrackMesh } from './track/trackMesh.js';
import { buildCity, updateBillboard } from './track/cityScenery.js';
import { LapTracker, gridS } from './track/checkpoints.js';
import { CAR_SPECS, PLAYER_DEFAULT } from './cars/carSpecs.js';
import { buildCarModel } from './cars/carModels.js';
import { DriftPhysics } from './cars/carPhysics.js';
import { AiDriver } from './ai/aiDriver.js';
import { RaceManager } from './race/raceManager.js';
import { ChaseCamera } from './camera/chaseCamera.js';
import { TireSmoke } from './fx/tireSmoke.js';
import { SkidMarks } from './fx/skidMarks.js';
import { LightTrail } from './fx/lightTrails.js';
import { Sparks, Confetti } from './fx/sparks.js';
import { SpeedLines } from './fx/speedLines.js';
import { Hud } from './ui/hud.js';
import { Minimap } from './ui/minimap.js';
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

// World.
const path = createTrackPath();
buildTrackMesh(path, scene);
const { billboard } = buildCity(path, scene);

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
const minimap = new Minimap(path);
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

const menus = new Menus(
  (carId) => {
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
    car.model.position.copy(car.physics.worldPosition());
    car.model.rotation.set(0, car.physics.worldYaw(), 0);
    trails[car.spec.id].clear();
  }
  skids.clearAll();
  hud.hideCount();
}

function startRace() {
  hideResults();
  hud.showDriving();
  placeOnGrid();
  race.startCountdown();
  state = 'countdown';
  hud.setLights(0);
  hud.setCount('');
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
      hud.showBanner('GO!');
      audio.beep(true);
      if (input.throttle > 0) {
        player.physics.boostTimer = 0.9;
        hud.showToast('PERFECT START!');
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
      const btn = renderResults(e.results, player.name);
      hud.hideDriving();
      btn.addEventListener('click', () => startRace());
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

  // Player.
  const pBoostBefore = player.physics.boostTimer > 0;
  if (state === 'racing') {
    player.physics.update(dt, input.driveInput(), draftMultiplier(player));
    if (!pBoostBefore && player.physics.boostTimer > 0) audio.boost();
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
      car.physics.update(dt, aiInput, draftMultiplier(car));
    }
  }

  // Models follow physics; wheels spin with speed.
  for (const car of cars) {
    car.model.position.copy(car.physics.worldPosition());
    car.model.rotation.set(0, car.physics.worldYaw(), car.physics.bank() + car.physics.heading * 0.12);
    const spin = car.physics.speed * dt * 2.2;
    for (const w of car.model.userData.wheels) w.rotation.x += spin;
  }

  // Effects per car.
  for (const car of cars) {
    const phys = car.physics;
    if (phys.drifting && state === 'racing' && frame % 2 === 0) {
      const w = rearWheelWorld(car);
      smoke.spawn(w.left, car.spec.trail, 1);
      smoke.spawn(w.right, car.spec.trail, 1);
      skids.add(car.spec.id, w.left, w.right);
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
  hud.update({
    pos: me.pos,
    lap: player.lapTracker.lap,
    raceTime: race.time,
    bestLap: player.lapTracker.bestLap(),
    gap: me.gap,
    section: sectionAt(player.physics.s / path.length).name,
    speedKmh: pp.speedKmh,
    charge: pp.charge,
    boosting: pp.boostTimer > 0,
  });
  hud.tick(dt);
  minimap.draw(cars);
  billboardT += dt;
  if (billboardT > 0.5) {
    billboardT = 0;
    updateBillboard(billboard, me.pos, Math.min(player.lapTracker.lap, CONFIG.laps), CONFIG.laps);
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
  const ctx = { path, cars, race, hud, minimap, chase, fx, billboard, scene, camera };
  const result = applyShotMode(shot, ctx);
  frozen = true;
  if (result.camera) frozenCamera = result.camera;
  minimap.draw(cars);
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
