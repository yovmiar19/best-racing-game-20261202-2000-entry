// SHIBUYA DRIFT — the race itself: countdown, laps, positions, finish.
// States: 'menu' -> 'countdown' -> 'racing' -> 'finished'. The countdown
// lights five red lamps one by one, then 3-2-1-GO. Positions come from each
// car's total progress (laps completed plus arc distance). The race ends
// when the player crosses the line after the final lap; the results table
// ranks everyone by finish time, or by progress if they are still out.
import { CONFIG } from '../config.js';
import { LapTracker, formatTime, startLineS } from '../track/checkpoints.js';

export const RACE_STATES = ['menu', 'countdown', 'racing', 'finished'];

export class RaceManager {
  constructor(path, cars) {
    this.path = path;
    this.cars = cars; // [{ physics, lapTracker, isPlayer, name, spec }]
    this.state = 'menu';
    this.time = 0; // race clock (runs from the green light)
    this.countdownT = 0;
    this.lightsOn = 0;
    this.countNumber = null;
    this.goShown = false;
    this.finishDistance = CONFIG.laps * path.length + startLineS();
    this.results = null;
    this.finalLapShown = false;
    this.playerProgress = 0;
    this.player = cars.find((c) => c.isPlayer) || cars[0];
  }

  /** Re-point the race at a new circuit (track switch / cup advance). */
  setTrack(path) {
    this.path = path;
    this.finishDistance = CONFIG.laps * path.length + startLineS();
  }

  startCountdown() {
    this.state = 'countdown';
    this.countdownT = 0;
    this.lightsOn = 0;
    this.countNumber = null;
    this.goShown = false;
    this.time = 0;
    for (const c of this.cars) {
      c.lapTracker.reset(c.physics.s);
      c.lapTracker.currentLapStart = 0;
      c.finished = false;
      c.finishTime = null;
    }
  }

  /** Advance the race clock; dt is real seconds. Returns events for the HUD. */
  update(dt) {
    const events = [];
    if (this.state === 'countdown') {
      this.countdownT += dt;
      const wantLights = Math.min(5, Math.floor(this.countdownT / CONFIG.lightInterval) + 1);
      if (wantLights !== this.lightsOn) {
        this.lightsOn = wantLights;
        events.push({ type: 'light', n: this.lightsOn });
      }
      const countAt = 5 * CONFIG.lightInterval;
      const num = Math.floor((this.countdownT - countAt) / 0.7) + 1;
      if (this.countdownT >= countAt && num <= CONFIG.countNumbers) {
        const shown = CONFIG.countNumbers - num + 1;
        if (shown !== this.countNumber) {
          this.countNumber = shown;
          events.push({ type: 'count', n: shown });
        }
      }
      if (this.countdownT >= countAt + CONFIG.countNumbers * 0.7) {
        this.state = 'racing';
        this.goShown = true;
        events.push({ type: 'go' });
      }
      return events;
    }
    if (this.state === 'racing') {
      this.time += dt;
      for (const c of this.cars) {
        if (c.finished) continue;
        const lapDone = c.lapTracker.update(c.physics.s, this.time);
        if (lapDone) events.push({ type: 'lap', car: c, lap: c.lapTracker.lap });
        if (c.lapTracker.lap === CONFIG.laps && !this.finalLapShown && c.isPlayer) {
          this.finalLapShown = true;
          events.push({ type: 'finalLap' });
        }
        // Finish: the player (or an AI) has driven the full race distance.
        const progress = c.lapTracker.progress(c.physics.s);
        if (progress >= this.finishDistance) {
          c.finished = true;
          c.finishTime = this.time;
          events.push({ type: 'finish', car: c });
        }
      }
      this.playerProgress = this.player.lapTracker.progress(this.player.physics.s);
      if (this.player.finished && !this.results) {
        this.buildResults();
        this.state = 'finished';
        events.push({ type: 'results', results: this.results });
      }
      return events;
    }
    return events;
  }

  /** Ranked list: position, car, total time or gap, best lap. */
  positions() {
    const ranked = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.lapTracker.progress(b.physics.s) - a.lapTracker.progress(a.physics.s);
    });
    return ranked.map((c, i) => ({
      pos: i + 1,
      car: c,
      gap: i === 0 ? 0 : gapSeconds(ranked[0], c),
    }));
  }

  /** Gap in seconds to the car ahead, from progress and speed. */
  gapToAhead(car) {
    const order = this.positions();
    const idx = order.findIndex((p) => p.car === car);
    if (idx <= 0) return 0;
    return order[idx].gap;
  }

  buildResults() {
    const order = this.positions();
    this.results = order.map((p) => ({
      pos: p.pos,
      name: p.car.name,
      spec: p.car.spec,
      total: p.car.finished ? p.car.finishTime : null,
      gap: p.car.finished ? null : p.gap,
      bestLap: p.car.lapTracker.bestLap(),
    }));
    return this.results;
  }
}

function gapSeconds(leader, car) {
  if (car.finished && leader.finished) return car.finishTime - leader.finishTime;
  const dProgress = leader.lapTracker.progress(leader.physics.s) - car.lapTracker.progress(car.physics.s);
  const speed = Math.max(8, car.physics.speed);
  return dProgress / speed;
}

export { formatTime };
