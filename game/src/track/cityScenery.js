// SHIBUYA DRIFT — the city around the loop: box buildings with emissive
// window grids, runtime canvas-text neon signs with invented names, the
// red-and-white Akari Tower, the dark canal beside the Esses, paper lanterns
// over the Alley Chicane, and a giant video billboard showing the race.
// Nothing here is a real brand; every sign is drawn at runtime.
import * as THREE from 'three';
import { makeTextSign } from './trackMesh.js';

// Invented shop names only — no real brands, no film references.
const SIGNS = [
  { text: 'HIKARI', fg: '#ff2e88', glow: '#ff2e88' },
  { text: 'AKARI', fg: '#7df9ff', glow: '#7df9ff' },
  { text: 'NEON RAMEN', fg: '#ffe14d', glow: '#ff9d00' },
  { text: 'DRIFT 24H', fg: '#39ffa0', glow: '#39ffa0' },
  { text: 'KAZE', fg: '#ff5a3c', glow: '#ff5a3c' },
  { text: 'HOTARU', fg: '#ffe14d', glow: '#ffe14d' },
  { text: 'LOOP CAFE', fg: '#a55cff', glow: '#a55cff' },
  { text: 'SUSHI 8', fg: '#7df9ff', glow: '#ff2e88' },
  { text: 'TOWER 8', fg: '#ff2e88', glow: '#7df9ff' },
  { text: 'MIDNIGHT', fg: '#39ffa0', glow: '#7df9ff' },
];

/** A seeded pseudo-random number (deterministic city, same every load). */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Build the city and add it to the scene. Returns { billboard } for the HUD.
 *  `def` is the track registry entry: it picks where the lantern strings
 *  hang and where the tower and billboard stand for this circuit. */
export function buildCity(path, scene, def = null) {
  const group = new THREE.Group();
  group.name = 'CityScenery';
  const rand = mulberry32(20261202);

  // --- Ground: a big dark plane so the world has a floor. ------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, 900),
    new THREE.MeshStandardMaterial({ color: 0x1e1b30, roughness: 0.9 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.15, -20);
  group.add(ground);

  // --- Sky dome: magenta horizon -> indigo -> deep blue. -------------------
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 4;
  skyCanvas.height = 256;
  const sg = skyCanvas.getContext('2d');
  const grad = sg.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0b1038');
  grad.addColorStop(0.45, '#2c1a6e');
  grad.addColorStop(0.75, '#7a2d6e');
  grad.addColorStop(1, '#d64a8a');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(700, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  group.add(sky);

  // --- Buildings: boxes on a grid, kept clear of the track corridor. -------
  const windowTex = makeWindowTexture();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const buildingMats = [];
  for (let i = 0; i < 6; i++) {
    buildingMats.push(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(0.68 + rand() * 0.08, 0.35, 0.12 + rand() * 0.08),
        roughness: 0.85,
        emissive: 0xffffff,
        emissiveMap: windowTex,
        emissiveIntensity: 0.9,
      }),
    );
  }
  let placed = 0;
  let guard = 0;
  while (placed < 130 && guard++ < 3000) {
    const x = -420 + rand() * 840;
    const z = -260 + rand() * 480;
    if (nearTrack(path, x, z, 26)) continue;
    if (Math.abs(x) < 40 && Math.abs(z) < 40) continue; // keep the crossing clear
    const w = 14 + rand() * 22;
    const d = 14 + rand() * 22;
    const h = 14 + rand() * 62;
    const b = new THREE.Mesh(boxGeo, buildingMats[placed % buildingMats.length]);
    b.scale.set(w, h, d);
    b.position.set(x, h / 2 - 0.15, z);
    group.add(b);
    // Rooftop beacon on the tallest few.
    if (h > 60 && rand() < 0.5) {
      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.7, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xff2e4d }),
      );
      beacon.position.set(x, h + 1, z);
      group.add(beacon);
    }
    placed++;
  }

  // --- Neon signs on the buildings facing the start straight. --------------
  // Fixed spots, but only where the sign would not hang over the road:
  // the other circuits run through some of SCRAMBLE X's sign spots.
  const signSpots = [
    [60, 26, 96, 0.4],
    [150, 30, 92, 0.2],
    [240, 34, 88, -0.3],
    [-40, 24, 84, 0.1],
    [300, 28, 20, -1.2],
    [110, 22, -120, 2.8],
    [-120, 30, -70, 0.9],
    [-220, 26, 40, 1.4],
    [80, 20, 60, 0.6],
    [-180, 32, -30, 2.2],
  ].filter(([x, , z]) => !nearTrack(path, x, z, 30));
  signSpots.forEach(([x, y, z, ry], i) => {
    const s = SIGNS[i % SIGNS.length];
    const sign = makeTextSign(s.text, s.fg, s.glow, 512, 128);
    sign.position.set(x, y, z);
    sign.rotation.y = ry;
    group.add(sign);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(s.glow),
        color: new THREE.Color(s.glow),
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    halo.scale.set(26, 10, 1);
    halo.position.copy(sign.position);
    group.add(halo);
  });

  // Track bounds, for placing the tower clear of every circuit.
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < 120; i++) {
    const v = path.pointAt((i / 120) * path.length);
    minX = Math.min(minX, v.x);
    maxX = Math.max(maxX, v.x);
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }

  // --- Akari Tower: invented red-and-white lattice tower, the landmark. ----
  const tower = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc22430, roughness: 0.6, emissive: 0x40060a });
  const white = new THREE.MeshStandardMaterial({ color: 0xf0ede4, roughness: 0.6 });
  let ty = 0;
  for (let level = 0; level < 7; level++) {
    const w = 16 - level * 1.7;
    const h = 9;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), level % 2 === 0 ? red : white);
    seg.position.y = ty + h / 2;
    tower.add(seg);
    ty += h;
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2, 12, 8), red);
  spire.position.y = ty + 6;
  tower.add(spire);
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2e4d }),
  );
  tip.position.y = ty + 12.5;
  tower.add(tip);
  tower.position.set(minX - 55, 0, maxZ + 55);
  group.add(tower);

  // --- Canal: dark water beside the Esses, with a lantern rail. ------------
  // SCRAMBLE X only: the fixed canal sits on the Yokocho loop's back cut.
  if (!def || def.id === 'scramble') {
    const canal = new THREE.Mesh(
    new THREE.PlaneGeometry(190, 16),
    new THREE.MeshStandardMaterial({ color: 0x0a1a2e, roughness: 0.15, metalness: 0.7 }),
  );
  canal.rotation.x = -Math.PI / 2;
  canal.rotation.z = 0.12;
  canal.position.set(120, 0.02, -152);
  group.add(canal);
  const lanternGeo = new THREE.SphereGeometry(0.55, 8, 6);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff9d5c });
  const lanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 24);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 24; i++) {
    const x = 40 + i * 7;
    const z = -140 - Math.sin(i * 0.4) * 4;
    m4.makeTranslation(x, 1.6, z);
    lanterns.setMatrixAt(i, m4);
  }
  group.add(lanterns);
  }
  // Paper lanterns over the alley / chicane stretch of this circuit.
  const lanternGeo = new THREE.SphereGeometry(0.55, 8, 6);
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff9d5c });
  const m4 = new THREE.Matrix4();
  const [lanU0, lanU1] = def ? def.lanternU : [0.88, 0.98];
  const chicaneLanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, 18);
  for (let i = 0; i < 18; i++) {
    const u = lanU0 + (i / 18) * (lanU1 - lanU0);
    const s = u * path.length;
    const f = path.frameAt(s);
    m4.makeTranslation(f.point.x, f.point.y + 5.2, f.point.z);
    chicaneLanterns.setMatrixAt(i, m4);
  }
  group.add(chicaneLanterns);

  // --- Giant video billboard over the start straight (shows race position). -
  // Placed off the track at u = 0.06, facing the grid, on every circuit.
  const billboard = makeBillboard();
  const bf = path.frameAt(0.06 * path.length);
  billboard.position.set(
    bf.point.x + bf.normal.x * 45,
    bf.point.y + 24,
    bf.point.z + bf.normal.z * 45,
  );
  billboard.rotation.y = Math.atan2(bf.tangent.x, bf.tangent.z) + Math.PI;
  group.add(billboard);

  scene.add(group);
  return { billboard };
}

/** Emissive window-grid texture shared by the buildings. */
function makeWindowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 64, 128);
  const rand = mulberry32(7);
  for (let y = 4; y < 124; y += 10) {
    for (let x = 4; x < 60; x += 10) {
      if (rand() < 0.55) {
        const warm = rand() < 0.6;
        g.fillStyle = warm ? '#ffd9a0' : '#7df9ff';
        g.globalAlpha = 0.5 + rand() * 0.5;
        g.fillRect(x, y, 6, 6);
      }
    }
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft glow sprite texture in a given colour. */
function glowTexture(color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The billboard canvas + mesh; its text is updated live with the position. */
function makeBillboard() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 12.75),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(35, 13.75, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x1a1d30, roughness: 0.6 }),
  );
  frame.position.z = -0.4;
  const g = new THREE.Group();
  g.add(frame);
  g.add(mesh);
  const posts = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 14, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x232742, roughness: 0.8 }),
  );
  posts.position.set(-14, -13, -0.5);
  g.add(posts);
  const posts2 = posts.clone();
  posts2.position.x = 14;
  g.add(posts2);
  g.userData.canvas = canvas;
  g.userData.tex = tex;
  return g;
}

/** Update the billboard's text (position + lap), called a few times a second. */
export function updateBillboard(billboard, pos, lap, laps) {
  const c = billboard.userData.canvas;
  const g = c.getContext('2d');
  g.fillStyle = '#0d0a24';
  g.fillRect(0, 0, 512, 192);
  g.textAlign = 'center';
  g.fillStyle = '#ff2e88';
  g.font = 'bold 92px Arial, sans-serif';
  g.shadowColor = '#ff2e88';
  g.shadowBlur = 22;
  g.fillText(`P${pos}`, 256, 104);
  g.shadowBlur = 0;
  g.fillStyle = '#7df9ff';
  g.font = 'bold 34px Arial, sans-serif';
  g.fillText(`SHIBUYA DRIFT — LAP ${lap}/${laps}`, 256, 164);
  billboard.userData.tex.needsUpdate = true;
}

/** True when (x, z) is within `dist` metres of the track centreline. */
function nearTrack(path, x, z, dist) {
  for (let i = 0; i < 120; i++) {
    const v = path.pointAt((i / 120) * path.length);
    const dx = v.x - x;
    const dz = v.z - z;
    if (dx * dx + dz * dz < dist * dist) return true;
  }
  return false;
}
