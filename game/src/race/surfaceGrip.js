// SHIBUYA DRIFT — surface grip zones: what the road is made of changes
// how a car plays, without touching steering. Each track's registry entry
// lists its zones as lap fractions with a top-speed multiplier and a label
// for the HUD. Painted crosswalk stripes and steel plates run slower than
// plain asphalt; the expressway runs a touch faster. The multiplier folds
// into the top-speed multiplier the physics step already takes, so the
// handling code itself never changes.
import { CONFIG } from '../config.js';

/** Top-speed multiplier and label for a car at arc distance s on a track. */
export function surfaceAt(def, s, trackLength) {
  const u = (((s / trackLength) % 1) + 1) % 1;
  for (const z of def.surfaceZones || []) {
    if (u >= z.u0 && u < z.u1) return { top: z.top, label: z.label };
  }
  return { top: 1, label: 'ASPHALT' };
}

/** The road's half-width for a track (kept at the shared value: the
 *  walls sit at the same place on every circuit, only the scenery closes in). */
export function roadHalfWidth() {
  return CONFIG.roadHalfWidth;
}
