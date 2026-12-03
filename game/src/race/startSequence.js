// SHIBUYA DRIFT — the start that feels like a start. The countdown plays
// on the giant building screen above the grid (the billboard that normally
// shows position and lap), while the signal gantry over the start line
// runs red -> yellow -> green. Throttle held on green is a perfect launch:
// a burst of sparks at the rear wheels and a short boost. This module owns
// the gantry lamps and the billboard countdown; the race manager still
// owns the countdown clock itself.
import * as THREE from 'three';

const GANTRY_PHASES = {
  red: [0xff1f2e, 0xff1f2e, 0xff1f2e],
  yellow: [0xffe14d, 0xffe14d, 0xffe14d],
  green: [0x0a2e16, 0x0a2e16, 0x39ffa0],
  off: [0x1a0a0e, 0x1a0a0e, 0x1a0a0e],
};

/** Find the three gantry lamps the track mesh built over the start line. */
export function findGantryLamps(scene) {
  return [0, 1, 2].map((i) => scene.getObjectByName(`gantry-light-${i}`)).filter(Boolean);
}

/** Light the gantry lamps for one phase: 'red' | 'yellow' | 'green' | 'off'. */
export function setGantryPhase(lamps, phase) {
  const colors = GANTRY_PHASES[phase] || GANTRY_PHASES.off;
  lamps.forEach((lamp, i) => {
    if (lamp && lamp.material) lamp.material.color.setHex(colors[i]);
  });
}

/** The phase for a countdown time: red while the lamps fill, yellow on the
 *  last number, green at GO. */
export function gantryPhaseFor(countdownT, countNumbers, lightInterval) {
  const countAt = 5 * lightInterval;
  if (countdownT < countAt) return 'red';
  const num = Math.floor((countdownT - countAt) / 0.7) + 1;
  if (num < countNumbers) return 'red';
  if (num === countNumbers) return 'yellow';
  return 'green';
}

/** Paint the countdown number onto the giant building screen. */
export function updateBillboardCountdown(billboard, text, sub = 'SHIBUYA DRIFT') {
  if (!billboard) return;
  const c = billboard.userData.canvas;
  const g = c.getContext('2d');
  g.fillStyle = '#0d0a24';
  g.fillRect(0, 0, 512, 192);
  g.textAlign = 'center';
  const isGo = text === 'GO!';
  g.fillStyle = isGo ? '#39ffa0' : '#ff2e88';
  g.font = 'bold 92px Arial, sans-serif';
  g.shadowColor = isGo ? '#39ffa0' : '#ff2e88';
  g.shadowBlur = 22;
  g.fillText(text, 256, 104);
  g.shadowBlur = 0;
  g.fillStyle = '#7df9ff';
  g.font = 'bold 34px Arial, sans-serif';
  g.fillText(sub, 256, 164);
  billboard.userData.tex.needsUpdate = true;
}
