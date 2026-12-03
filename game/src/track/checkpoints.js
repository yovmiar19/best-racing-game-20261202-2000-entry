// SHIBUYA DRIFT — lap gates and race progress.
// Each car owns a LapTracker: it counts wraps of the track's arc distance,
// so a lap is only credited when the car actually drives the whole loop.
import { CONFIG } from '../config.js';

export class LapTracker {
  constructor(trackLength) {
    this.length = trackLength;
    this.reset(0);
  }

  reset(startS) {
    this.prevS = startS;
    this.lap = 1;
    this.distance = 0; // metres driven since the green light
    this.lapStartDistance = 0;
    this.finished = false;
    this.finishDistance = null;
    this.lapTimes = [];
    this.currentLapStart = 0;
  }

  /** Feed the car's current arc distance; returns true when a lap completes. */
  update(s, raceTime) {
    // Wrap detection: s jumps from near length to near 0 at the crossing.
    if (this.prevS > this.length * 0.75 && s < this.length * 0.25) {
      const lapTime = raceTime - this.currentLapStart;
      if (this.lap > 0) this.lapTimes.push(lapTime);
      this.currentLapStart = raceTime;
      this.lap++;
      this.prevS = s;
      return true;
    }
    this.prevS = s;
    return false;
  }

  /** Total race progress (metres) for ranking: laps completed plus position. */
  progress(s) {
    return (this.lap - 1) * this.length + s;
  }

  bestLap() {
    return this.lapTimes.length ? Math.min(...this.lapTimes) : null;
  }

  lastLap() {
    return this.lapTimes.length ? this.lapTimes[this.lapTimes.length - 1] : null;
  }
}

/** Format seconds as M:SS.cc (e.g. 3:02.41). */
export function formatTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

/** The start line's arc distance and the grid's, shared by race and shots. */
export function startLineS() {
  return 30;
}

export function gridS(trackLength, row, side) {
  const s = startLineS() - 14 - row * CONFIG.gridSpacing;
  return ((s % trackLength) + trackLength) % trackLength;
}
