// SHIBUYA DRIFT — the road itself: ribbon mesh, kerbs, barriers, bridge
// supports, start gantry, checkered finish arch, zebra crossing, lamp posts
// and the painted grid boxes. Everything follows the TrackPath spline.
import * as THREE from 'three';
import { CONFIG } from '../config.js';

const ROAD_SEGMENTS = 560;
const HALF = CONFIG.roadHalfWidth;

/** A canvas texture with a soft radial glow, for lamps and neon halos. */
export function makeGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build the whole track mesh group and add it to the scene.
 *  `def` is the track registry entry: it picks the kerb ranges, the zebra
 *  crossing, the bridge pillars and the road tint for this circuit. */
export function buildTrackMesh(path, scene, def = null) {
  const group = new THREE.Group();
  group.name = 'TrackMesh';

  // --- Road ribbon -------------------------------------------------------
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= ROAD_SEGMENTS; i++) {
    const s = (i / ROAD_SEGMENTS) * path.length;
    path.pointAt(s, p);
    path.tangentAt(s, t);
    path.normalAt(s, n);
    const camber = path.camberAt(s);
    // Camber rotates the road cross-section about the tangent.
    const cosB = Math.cos(camber);
    const sinB = Math.sin(camber);
    const lx = n.x * cosB;
    const lz = n.z * cosB;
    const ly = sinB; // left edge rises when cambered into a left turn
    positions.push(p.x - lx * HALF, p.y - ly * HALF, p.z - lz * HALF);
    positions.push(p.x + lx * HALF, p.y + ly * HALF, p.z + lz * HALF);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, s / 14, 1, s / 14);
    if (i < ROAD_SEGMENTS) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  const roadMat = new THREE.MeshStandardMaterial({
    color: def ? def.roadTint : CONFIG.roadColor,
    roughness: 0.45,
    metalness: 0.05,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.name = 'Road';
  group.add(road);

  // --- Centre dashed line + edge lines (thin ribbons just above the road) --
  const lineMat = new THREE.MeshBasicMaterial({ color: CONFIG.roadLine });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0x8f96b8 });
  addRibbon(group, path, 0, 0.18, 0.02, lineMat, 3.2, 6.4, dashMat); // centre dashes
  addRibbon(group, path, -HALF + 0.35, 0.16, 0.02, lineMat, 0, 0); // left edge, solid
  addRibbon(group, path, HALF - 0.35, 0.16, 0.02, lineMat, 0, 0); // right edge, solid

  // --- Kerbs: red/white blocks on the outside of the tight corners --------
  const kerbGeo = new THREE.BoxGeometry(0.9, 0.22, 2.2);
  const kerbMatA = new THREE.MeshStandardMaterial({ color: CONFIG.kerbA, roughness: 0.6 });
  const kerbMatB = new THREE.MeshStandardMaterial({ color: CONFIG.kerbB, roughness: 0.6 });
  const kerbSpots = [];
  for (const [u0, u1, side] of def ? def.kerbRanges : [[0.19, 0.3, -1], [0.87, 0.99, 1]]) {
    for (let u = u0; u < u1; u += 0.006) kerbSpots.push([u, side]);
  }
  let ki = 0;
  for (const [u, side] of kerbSpots) {
    const s = u * path.length;
    const f = path.frameAt(s);
    const x = f.point.x + f.normal.x * side * (HALF + 0.45);
    const z = f.point.z + f.normal.z * side * (HALF + 0.45);
    const k = new THREE.Mesh(kerbGeo, ki++ % 2 === 0 ? kerbMatA : kerbMatB);
    k.position.set(x, f.point.y + 0.1, z);
    k.rotation.y = Math.atan2(f.tangent.x, f.tangent.z);
    group.add(k);
  }

  // --- Barriers: low concrete walls along both edges of the elevated half --
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x3a3f55, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3c,
    emissive: 0x881100,
    roughness: 0.5,
  });
  for (const side of [-1, 1]) {
    const bPos = [];
    const bIdx = [];
    for (let i = 0; i <= 160; i++) {
      const u = 0.4 + (i / 160) * 0.47; // elevated half only (ramp -> sweep -> drop)
      const s = u * path.length;
      const f = path.frameAt(s);
      const bx = f.normal.x * side * (HALF + 0.7);
      const bz = f.normal.z * side * (HALF + 0.7);
      bPos.push(f.point.x + bx, f.point.y - 0.1, f.point.z + bz);
      bPos.push(f.point.x + bx, f.point.y + 1.0, f.point.z + bz);
      if (i < 160) {
        const a = i * 2;
        bIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setIndex(bIdx);
    bGeo.computeVertexNormals();
    group.add(new THREE.Mesh(bGeo, barrierMat));
    // Red rail on top of the barrier.
    const rGeo = new THREE.BoxGeometry(0.18, 0.18, 1);
    const railCount = 120;
    const rail = new THREE.InstancedMesh(rGeo, railMat, railCount * 2);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const eul = new THREE.Euler();
    let ri = 0;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < railCount; i++) {
        const u = 0.4 + (i / railCount) * 0.47;
        const s = u * path.length;
        const f = path.frameAt(s);
        eul.set(0, Math.atan2(f.tangent.x, f.tangent.z), 0);
        q.setFromEuler(eul);
        m4.compose(
          new THREE.Vector3(
            f.point.x + f.normal.x * sd * (HALF + 0.7),
            f.point.y + 1.1,
            f.point.z + f.normal.z * sd * (HALF + 0.7),
          ),
          q,
          new THREE.Vector3(1, 1, (path.length * 0.47) / railCount),
        );
        rail.setMatrixAt(ri++, m4);
      }
    }
    group.add(rail);
  }

  // --- Bridge pillars under the overpass crossing (SCRAMBLE X only) -------
  if (!def || def.hasBridge) {
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x2c3040, roughness: 0.9 });
    for (const [px, pz] of [[-14, -8], [14, 8], [-8, 14], [10, -14]]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14, 2.2), pillarMat);
      pillar.position.set(px, 7, pz);
      group.add(pillar);
    }
  }

  // --- Start gantry + checkered finish arch -------------------------------
  const startS = 30; // metres past the crossing
  const f = path.frameAt(startS);
  const yaw = Math.atan2(f.tangent.x, f.tangent.z);
  const gantry = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x22263a, roughness: 0.6, metalness: 0.4 });
  for (const sd of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.5, 0.8), postMat);
    post.position.set(f.normal.x * sd * (HALF + 1.2), 3.75, f.normal.z * sd * (HALF + 1.2));
    gantry.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry((HALF + 1.2) * 2 + 1.6, 1.6, 1.0), postMat);
  beam.position.y = 7.2;
  gantry.add(beam);
  // Checkered arch panel.
  const checkCanvas = document.createElement('canvas');
  checkCanvas.width = 256;
  checkCanvas.height = 32;
  const cg = checkCanvas.getContext('2d');
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 2; y++) {
      cg.fillStyle = (x + y) % 2 === 0 ? '#111111' : '#f5f5f5';
      cg.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const checkTex = new THREE.CanvasTexture(checkCanvas);
  checkTex.colorSpace = THREE.SRGBColorSpace;
  const arch = new THREE.Mesh(
    new THREE.PlaneGeometry((HALF + 1.2) * 2, 1.5),
    new THREE.MeshBasicMaterial({ map: checkTex, side: THREE.DoubleSide }),
  );
  arch.position.y = 5.9;
  gantry.add(arch);
  // Neon "SHIBUYA DRIFT" sign on the gantry, facing the approaching cars.
  const sign = makeTextSign('SHIBUYA DRIFT', '#ff2e88', '#7df9ff', 512, 96);
  sign.position.y = 8.6;
  sign.rotation.y = Math.PI;
  gantry.add(sign);
  // Signal gantry lamps: three lamps under the beam, red -> yellow -> green
  // with the countdown (found by name from startSequence.js).
  for (let i = 0; i < 3; i++) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x1a0a0e }),
    );
    lamp.name = `gantry-light-${i}`;
    lamp.position.set((i - 1) * 3.2, 6.4, 0.55);
    gantry.add(lamp);
  }
  gantry.position.copy(f.point);
  gantry.rotation.y = yaw;
  group.add(gantry);

  // --- Zebra crossing at the Scramble Hairpin (SCRAMBLE X only) ------------
  if (!def || def.zebraU !== null) {
    const hairS = (def ? def.zebraU : 0.24) * path.length;
    const hf = path.frameAt(hairS);
    const zebraMat = new THREE.MeshStandardMaterial({ color: 0xe8ecf5, roughness: 0.6 });
    for (let i = -5; i <= 5; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 - 1, 0.04, 1.4), zebraMat);
      stripe.rotation.y = Math.atan2(-hf.tangent.x, -hf.tangent.z);
      stripe.position.set(
        hf.point.x + hf.tangent.x * i * 2.2,
        hf.point.y + 0.03,
        hf.point.z + hf.tangent.z * i * 2.2,
      );
      group.add(stripe);
    }
  }

  // --- Steel road plates on the slippery zones (YOKOCHO KNOT) --------------
  if (def) {
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x707a99, roughness: 0.35, metalness: 0.3, emissive: 0x1a2038,
    });
    const seamMat = new THREE.MeshStandardMaterial({ color: 0x1a1d2e, roughness: 0.6 });
    for (const z of def.surfaceZones || []) {
      if (z.label !== 'STEEL PLATES') continue;
      const n = Math.max(2, Math.round((z.u1 - z.u0) * path.length / 9));
      for (let i = 0; i < n; i++) {
        const u = z.u0 + ((i + 0.5) / n) * (z.u1 - z.u0);
        const s = u * path.length;
        const pf = path.frameAt(s);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 - 0.6, 0.05, 7.5), plateMat);
        plate.rotation.y = Math.atan2(pf.tangent.x, pf.tangent.z);
        plate.position.set(pf.point.x, pf.point.y + 0.03, pf.point.z);
        group.add(plate);
        const seam = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 - 0.6, 0.06, 0.18), seamMat);
        seam.rotation.y = plate.rotation.y;
        seam.position.set(
          pf.point.x + pf.tangent.x * 3.8,
          pf.point.y + 0.03,
          pf.point.z + pf.tangent.z * 3.8,
        );
        group.add(seam);
      }
    }
  }

  // --- Grid boxes on the start straight ------------------------------------
  const gridMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 });
  for (let row = 0; row < 2; row++) {
    for (const sd of [-1, 1]) {
      const gs = startS - 14 - row * CONFIG.gridSpacing;
      const gf = path.frameAt(gs);
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 4.6), gridMat);
      box.rotation.y = Math.atan2(gf.tangent.x, gf.tangent.z);
      box.position.set(
        gf.point.x + gf.normal.x * sd * 3.1,
        gf.point.y + 0.02,
        gf.point.z + gf.normal.z * sd * 3.1,
      );
      group.add(box);
    }
  }

  // --- Lamp posts along the whole loop (strobe effect at speed) ------------
  const lampCount = 90;
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 6.5, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2e42, roughness: 0.7 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
  const bulbGeo = new THREE.SphereGeometry(0.32, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
  const glowTex = makeGlowTexture('rgba(255,210,140,0.9)', 'rgba(255,210,140,0)');
  const glowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffc070,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < lampCount; i++) {
    const u = i / lampCount;
    const s = u * path.length;
    const fr = path.frameAt(s);
    const side = i % 2 === 0 ? -1 : 1;
    const bx = fr.point.x + fr.normal.x * side * (HALF + 1.1);
    const bz = fr.point.z + fr.normal.z * side * (HALF + 1.1);
    m4.makeTranslation(bx, fr.point.y + 3.25, bz);
    poles.setMatrixAt(i, m4);
    m4.makeTranslation(bx, fr.point.y + 6.6, bz);
    bulbs.setMatrixAt(i, m4);
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(4.5, 4.5, 1);
    glow.position.set(bx, fr.point.y + 6.6, bz);
    group.add(glow);
  }
  group.add(poles);
  group.add(bulbs);

  // --- Crowd silhouettes on stands beside the start straight ---------------
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0x0d0e18, roughness: 1 });
  const standMat = new THREE.MeshStandardMaterial({ color: 0x232742, roughness: 0.9 });
  const stand = new THREE.Mesh(new THREE.BoxGeometry(46, 2.2, 5), standMat);
  const sf = path.frameAt(startS - 4);
  stand.position.set(
    sf.point.x - sf.normal.x * (HALF + 7),
    sf.point.y + 1.1,
    sf.point.z - sf.normal.z * (HALF + 7),
  );
  stand.rotation.y = Math.atan2(sf.tangent.x, sf.tangent.z);
  group.add(stand);
  const personGeo = new THREE.CapsuleGeometry(0.26, 0.7, 3, 6);
  const crowd = new THREE.InstancedMesh(personGeo, crowdMat, 42);
  for (let i = 0; i < 42; i++) {
    const along = -20 + (i % 21) * 2;
    const rowY = 2.4 + Math.floor(i / 21) * 0.9;
    const px = sf.point.x - sf.normal.x * (HALF + 6 + Math.floor(i / 21) * 1.6) + sf.tangent.x * along;
    const pz = sf.point.z - sf.normal.z * (HALF + 6 + Math.floor(i / 21) * 1.6) + sf.tangent.z * along;
    m4.makeTranslation(px, sf.point.y + rowY, pz);
    crowd.setMatrixAt(i, m4);
  }
  group.add(crowd);

  scene.add(group);
  return group;
}

/** A thin ribbon following the track at a lateral offset (lane lines, kerbs). */
function addRibbon(group, path, lateral, width, lift, mat, dashLen, gapLen, dashMat) {
  const segs = 420;
  const pos = [];
  const idx = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const s = (i / segs) * path.length;
    path.pointAt(s, p);
    path.normalAt(s, n);
    const on = dashLen > 0 ? (s % (dashLen + gapLen)) < dashLen : true;
    const w = on ? width : 0.001;
    pos.push(p.x + n.x * (lateral - w / 2), p.y + lift, p.z + n.z * (lateral - w / 2));
    pos.push(p.x + n.x * (lateral + w / 2), p.y + lift, p.z + n.z * (lateral + w / 2));
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, dashMat && dashLen > 0 ? dashMat : mat);
  mesh.name = 'LaneLine';
  group.add(mesh);
}

/** A glowing canvas-text sign on a plane, for invented neon shop names. */
export function makeTextSign(text, fg, glow, w = 512, h = 128) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.font = `bold ${Math.floor(h * 0.62)}px Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = glow;
  g.shadowBlur = 26;
  g.fillStyle = fg;
  g.fillText(text, w / 2, h / 2);
  g.shadowBlur = 6;
  g.fillStyle = '#ffffff';
  g.fillText(text, w / 2, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // FrontSide only: a sign seen from behind shows mirrored text, so hide it.
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w / 48, h / 48), mat);
  return mesh;
}
