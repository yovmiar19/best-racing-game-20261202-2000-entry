// SHIBUYA DRIFT — Green-Light Apex: the corner that rewards braking early.
// Before each major corner stand three pedestrian-signal boards, Shibuya
// crossing style. They light red as you approach. Brake by the time you
// pass the first board and the corner's apex post turns green; clip the
// green apex and the drift-charge meter gains a bonus fill plus a short
// exit tow. Brake late and the apex stays red: no bonus, and the car runs
// wide. The reward feeds the existing drift charge and Spark Boost —
// there is no new resource, and nothing here writes steering input.
import { CONFIG } from '../config.js';

export const APEX_BONUS_CHARGE = 0.25; // +25% Spark meter fill
export const APEX_TOW_SECONDS = 2.5; // exit tow after a green apex
export const APEX_TOW_TOP = 1.06; // tow top-speed multiplier
const BOARD_SPACING = 15; // metres between the three signal boards
const ARM_WINDOW = 90; // metres before the first board the boards light up

/** One apex corner, built from a track registry entry. */
export class GreenLightApex {
  constructor(path, def) {
    this.path = path;
    this.zones = (def.apexZones || []).map((z) => {
      const apexS = z.u * path.length;
      return {
        name: z.name,
        apexS,
        boardS: [apexS - 3 * BOARD_SPACING, apexS - 2 * BOARD_SPACING, apexS - BOARD_SPACING],
        state: 'idle', // idle -> armed (braking early) | late (braked late) -> done
        lit: false,
        apexGreen: false,
      };
    });
    this.lastCallout = null;
    this.calloutAt = -10;
  }

  /** Reset every zone for a new lap / race. */
  reset() {
    for (const z of this.zones) {
      z.state = 'idle';
      z.lit = false;
      z.apexGreen = false;
    }
    this.lastCallout = null;
  }

  /**
   * Step one frame for the player. Returns a callout object when the apex
   * resolves ({ text, green }), or null. `braking` is true while the brake
   * pedal or the handbrake is held. Rewards are applied to the physics
   * object directly (charge fill + tow timer on the car record).
   */
  update(player, car, braking, raceTime) {
    const s = player.s;
    for (const z of this.zones) {
      const distToFirst = z.boardS[0] - s;
      // Light the boards red as the car closes on the first one.
      z.lit = distToFirst > 0 && distToFirst < ARM_WINDOW;
      if (z.state === 'idle') {
        // Passing the first board decides it: braking by then arms green.
        if (s >= z.boardS[0] && s < z.apexS) {
          z.state = braking ? 'armed' : 'late';
          z.apexGreen = z.state === 'armed';
        }
      } else if (z.state === 'armed' || z.state === 'late') {
        // The apex itself: reward a green clip, report a late one.
        if (s >= z.apexS) {
          z.state = 'done';
          if (z.apexGreen) {
            player.charge = Math.min(1, player.charge + APEX_BONUS_CHARGE);
            car.apexTow = APEX_TOW_SECONDS;
            const callout = { text: 'GREEN APEX · SPARK +25%', green: true };
            this.lastCallout = callout;
            this.calloutAt = raceTime;
            return callout;
          }
          const callout = { text: 'LATE — RED APEX', green: false };
          this.lastCallout = callout;
          this.calloutAt = raceTime;
          return callout;
        }
      }
    }
    // Re-arm the zones once the car has passed them all and crossed the line.
    const lastApex = this.zones[this.zones.length - 1];
    if (lastApex && s < this.zones[0].boardS[0] - ARM_WINDOW && lastApex.state === 'done') {
      this.reset();
    }
    return null;
  }

  /** True while the exit tow from a green apex is still running. */
  towActive(car) {
    return car.apexTow > 0;
  }

  /** Tick the tow timer down (called once per frame from the game loop). */
  tickTow(car, dt) {
    if (car.apexTow > 0) car.apexTow = Math.max(0, car.apexTow - dt);
  }

  /** The nearest zone ahead of the car, for the HUD (or null). */
  nextZone(s) {
    for (const z of this.zones) {
      if (s < z.apexS) return z;
    }
    return this.zones[0] || null;
  }
}
