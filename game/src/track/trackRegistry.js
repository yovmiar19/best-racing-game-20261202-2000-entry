// SHIBUYA DRIFT — the track registry: the three circuits of the
// Shibuya Night Cup. Each track is one closed Catmull-Rom spline through
// hand-placed control points, plus the things that make it play
// differently: its named sections, its surface zones (paint, steel,
// expressway asphalt — never weather) and its Green-Light Apex corners.
// SCRAMBLE X is the v2 Hikari-cho Loop, kept as the main track.
export const TRACKS = [
  {
    id: 'scramble',
    name: 'SCRAMBLE X',
    short: 'SCRAMBLE X',
    tagline: 'Figure-8 through the crossing, over the bridge',
    // The figure-8: east lobe at street level, Spiral Ramp climb, the
    // bridge over the start straight, elevated west lobe, Tower Drop home.
    points: [
      [0, 0, 0],
      [105, 0, 102],
      [225, 0, 96],
      [306, 0, 42],
      [324, 0, -42],
      [264, 0, -102],
      [165, 1, -120],
      [75, 4, -84],
      [-15, 8, -108],
      [-90, 12, -90],
      [0, 14, 0],
      [-105, 14, 24],
      [-210, 14, 66],
      [-300, 13, 24],
      [-306, 10, -60],
      [-255, 5, -114],
      [-165, 0, -132],
      [-150, 0, -10],
      [-60, 0, 30],
    ],
    sections: [
      { name: 'Neon Canyon', u0: 0.0, u1: 0.19 },
      { name: 'Scramble Hairpin', u0: 0.19, u1: 0.3 },
      { name: 'Canal Esses', u0: 0.3, u1: 0.4 },
      { name: 'Spiral Ramp', u0: 0.4, u1: 0.545 },
      { name: 'Overpass', u0: 0.545, u1: 0.61 },
      { name: 'Expressway Sweep', u0: 0.61, u1: 0.77 },
      { name: 'Tower Drop', u0: 0.77, u1: 0.87 },
      { name: 'Alley Chicane', u0: 0.87, u1: 1.0 },
    ],
    zebraU: 0.24,
    kerbRanges: [
      [0.19, 0.3, -1],
      [0.87, 0.99, 1],
    ],
    hasBridge: true,
    roadTint: 0x2e3242,
    lanternU: [0.88, 0.98],
    // Painted crosswalk stripes at the hairpin: lower grip, made for drifting.
    surfaceZones: [
      { u0: 0.19, u1: 0.3, top: 0.97, label: 'CROSSWALK PAINT' },
    ],
    apexZones: [
      { u: 0.235, name: 'Scramble Hairpin' },
      { u: 0.93, name: 'Alley Chicane' },
    ],
  },
  {
    id: 'loopline',
    name: 'LOOPLINE SPIRAL',
    short: 'LOOPLINE',
    tagline: 'Elevated expressway loop, corkscrew on-ramp',
    // Ground-level start, a tightening 270-degree climb onto the deck,
    // one long elevated oval, then the descent back to the start line.
    points: [
      [0, 0, 0],
      [70, 1, 50],
      [110, 4, 120],
      [70, 8, 170],
      [0, 11, 150],
      [-10, 13, 90],
      [40, 14, 40],
      [140, 15, 10],
      [240, 15, -40],
      [300, 15, -120],
      [260, 16, -200],
      [140, 16, -240],
      [0, 16, -230],
      [-140, 16, -220],
      [-260, 16, -160],
      [-300, 16, -60],
      [-260, 16, 40],
      [-160, 16, 110],
      [-60, 14, 140],
      [-20, 8, 110],
      [10, 2, 50],
    ],
    sections: [
      { name: 'Corkscrew Ramp', u0: 0.0, u1: 0.18 },
      { name: 'Expressway North', u0: 0.18, u1: 0.45 },
      { name: 'Far Sweep', u0: 0.45, u1: 0.62 },
      { name: 'Expressway South', u0: 0.62, u1: 0.85 },
      { name: 'Descent', u0: 0.85, u1: 1.0 },
    ],
    zebraU: null,
    kerbRanges: [[0.45, 0.62, -1]],
    hasBridge: false,
    roadTint: 0x363a4e,
    lanternU: [0.02, 0.1],
    // Long fast asphalt: the tow decides positions here, not the brakes.
    surfaceZones: [
      { u0: 0.18, u1: 0.85, top: 1.02, label: 'EXPRESSWAY' },
      { u0: 0.0, u1: 0.18, top: 0.98, label: 'CORKSCREW' },
    ],
    apexZones: [
      { u: 0.535, name: 'Far Sweep' },
      { u: 0.9, name: 'Descent Hairpin' },
    ],
  },
  {
    id: 'yokocho',
    name: 'YOKOCHO KNOT',
    short: 'YOKOCHO',
    tagline: 'Back-alley hairpins under the lanterns',
    // A small loop that folds back on itself twice: tight walls, steel
    // road plates, and three hairpins where braking early matters most.
    points: [
      [0, 0, 0],
      [60, 0, 20],
      [95, 0, -10],
      [85, 0, -55],
      [40, 0, -70],
      [15, 0, -110],
      [45, 0, -150],
      [100, 0, -145],
      [130, 0, -105],
      [105, 0, -70],
      [60, 0, -45],
      [30, 0, -5],
      [-20, 0, 10],
      [-45, 0, 50],
      [-10, 0, 70],
      [30, 0, 55],
    ],
    sections: [
      { name: 'Lantern Alley', u0: 0.0, u1: 0.25 },
      { name: 'Plate Hairpin', u0: 0.25, u1: 0.46 },
      { name: 'Back Cut', u0: 0.46, u1: 0.68 },
      { name: 'Knot Turn', u0: 0.68, u1: 0.88 },
      { name: 'Home Straight', u0: 0.88, u1: 1.0 },
    ],
    zebraU: null,
    kerbRanges: [
      [0.25, 0.46, 1],
      [0.68, 0.88, -1],
    ],
    hasBridge: false,
    roadTint: 0x272733,
    lanternU: [0.0, 0.46],
    // Steel road plates over the hairpins: slippery, so the car slides
    // wide unless the brakes come on early.
    surfaceZones: [
      { u0: 0.25, u1: 0.46, top: 0.94, label: 'STEEL PLATES' },
      { u0: 0.68, u1: 0.88, top: 0.94, label: 'STEEL PLATES' },
    ],
    apexZones: [
      { u: 0.32, name: 'Plate Hairpin' },
      { u: 0.56, name: 'Back Cut' },
      { u: 0.78, name: 'Knot Turn' },
    ],
  },
];

/** Look a track definition up by id (SCRAMBLE X when unknown). */
export function trackDef(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
