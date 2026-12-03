// SHIBUYA DRIFT — the four street cars. Stats are 1..4 (top, accel, grip,
// drift); each car has its own silhouette, livery and underglow colour so the
// field reads at a glance in the dark.
export const CAR_SPECS = [
  {
    id: 'kaze',
    name: 'KAZE R',
    tag: 'Balanced',
    top: 3,
    accel: 3,
    grip: 3,
    drift: 3,
    body: 0xf2f0ea, // pearl white
    accent: 0xd21f2b, // red centre stripe
    underglow: 0xff2e4d,
    trail: 0xff2e4d,
    length: 4.4,
    width: 1.9,
    height: 1.05,
    nose: 0.55, // sloped nose (0 = blunt, 1 = long wedge)
    wing: 1, // tall rear wing
    roof: 0.5,
    wheels: 0x1a1a1a,
    wheelAccent: 0xd21f2b,
  },
  {
    id: 'mame',
    name: 'MAME-BOX',
    tag: 'Hairpin King',
    top: 2,
    accel: 4,
    grip: 4,
    drift: 2,
    body: 0x7fd8b8, // mint green
    accent: 0xf5f5f0, // white roof
    underglow: 0x39ffa0,
    trail: 0x39ffa0,
    length: 3.4,
    width: 1.8,
    height: 1.75,
    nose: 0.05,
    wing: 0,
    roof: 1,
    wheels: 0x1a1a1a,
    wheelAccent: 0xf5f5f0,
  },
  {
    id: 'raijin',
    name: 'RAIJIN GT',
    tag: 'Straight Rocket',
    top: 4,
    accel: 2,
    grip: 2,
    drift: 3,
    body: 0x4b2a86, // deep violet
    accent: 0xd4a017, // gold wheels + stripe
    underglow: 0xa55cff,
    trail: 0xa55cff,
    length: 4.8,
    width: 1.95,
    height: 1.0,
    nose: 0.8, // long-nose fastback, cab far back
    wing: 0.5,
    roof: 0.35,
    wheels: 0x2a2118,
    wheelAccent: 0xd4a017,
  },
  {
    id: 'hotaru',
    name: 'HOTARU',
    tag: 'Drift Monster',
    top: 3,
    accel: 3,
    grip: 1,
    drift: 4,
    body: 0xf5d90a, // hi-vis yellow
    accent: 0x111111, // black bonnet
    underglow: 0xffe14d,
    trail: 0xffe14d,
    length: 4.3,
    width: 2.05,
    height: 0.95,
    nose: 0.7, // flat wide pop-up wedge
    wing: 0.6,
    roof: 0.4,
    wheels: 0x111111,
    wheelAccent: 0xf5d90a,
  },
];

export const PLAYER_DEFAULT = 'kaze';

/** Look a car spec up by id. */
export function carSpec(id) {
  return CAR_SPECS.find((c) => c.id === id) || CAR_SPECS[0];
}

/** A stat bar (1..4) as a string of filled/empty blocks for the menus. */
export function statBar(v) {
  return '●'.repeat(v) + '○'.repeat(4 - v);
}
