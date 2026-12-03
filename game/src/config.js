// SHIBUYA DRIFT — tuning constants for the whole game.
// One place for every number a designer would tweak: laps, speeds, colours,
// camera, fog and the drift-charge economy. Nothing here is read from the network.
export const CONFIG = {
  // Race
  laps: 3,
  cars: 4,
  gridRows: 2,
  gridSpacing: 9,
  gridOffset: 26, // metres before the start line the grid sits
  roadHalfWidth: 6.5,
  carHalfWidth: 1.1,

  // Speeds are km/h in the HUD; physics works in m/s (km/h / 3.6).
  // A stat point is worth roughly 6 km/h of top speed and 0.55 m/s^2 of accel.
  topSpeedBaseKmh: 168,
  topSpeedPerStatKmh: 6,
  accelBase: 9.5,
  accelPerStat: 0.55,
  brakeDecel: 26,
  drag: 0.03,
  offThrottleDrag: 1.6,
  steerRate: 1.9, // rad/s of heading change at full lock, scaled by speed
  gripAlign: 2.6, // 1/s the car realigns to the track tangent (higher = grippier)
  handbrakeGrip: 0.55,
  handbrakeSteer: 1.7,
  driftMinAngle: 0.22, // rad of slip before charge starts
  driftMinSpeedKmh: 55,
  chargeRate: 0.55, // charge per second at 30 deg slip and 100 km/h
  boostSeconds: 2.6,
  boostTopMultiplier: 1.32,
  boostAccel: 14,
  wallSpeedKeep: 0.68,
  draftRange: 12, // metres behind another car
  draftTopBonus: 0.06,
  // Rubber-band: AI ahead of the player slows, AI behind speeds up.
  // (Widened from the concept's 0.92/1.08 after the headless sim showed a
  // 5.5 s finish gap on this twisty track; the goal is a sub-2 s finish.)
  rubberBandAhead: 0.88,
  rubberBandBehind: 1.12,

  // Look
  skyTop: 0x0b1038,
  skyMid: 0x2c1a6e,
  skyHorizon: 0xd64a8a,
  fogColor: 0x2a1e5e,
  fogNear: 80,
  fogFar: 420,
  roadColor: 0x2e3242,
  roadLine: 0xd8dcef,
  kerbA: 0xe23b3b,
  kerbB: 0xf2f2f2,

  // Camera
  fovBase: 68,
  fovTop: 88,
  fovBoostKick: 6,
  camDistance: 7.5,
  camHeight: 2.8,
  camLag: 5.2,

  // FX
  smokeLife: 1.6,
  maxSkidSegments: 900,
  trailLength: 18,

  // Countdown (seconds)
  lightInterval: 0.55,
  countNumbers: 3,
};

export const KMH_TO_MS = 1 / 3.6;
export const MS_TO_KMH = 3.6;

/** A stat (1..4) turned into a top speed in km/h. */
export function topSpeedKmh(stat) {
  return CONFIG.topSpeedBaseKmh + (stat - 3) * CONFIG.topSpeedPerStatKmh;
}

/** A stat (1..4) turned into acceleration in m/s^2. */
export function accelMs2(stat) {
  return CONFIG.accelBase + (stat - 3) * CONFIG.accelPerStat;
}
