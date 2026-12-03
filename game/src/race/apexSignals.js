// SHIBUYA DRIFT — the Green-Light Apex hardware: three pedestrian-signal
// boards before each major corner and one neon apex post at the inside of
// the turn. The boards are dark posts with a red lamp that glows as the
// player approaches; the apex post is a tall neon tube that burns red
// until the player brakes early, then flips green. All meshes are built
// once per track and recoloured per frame — no geometry is rebuilt.
import * as THREE from 'three';
import { turnDirection } from '../ai/racingLine.js';

const BOARD_LATERAL = 8.2; // metres off the centreline, right-hand side
const APEX_LATERAL = 5.4; // inside of the turn, just off the road edge

/** Build the signal boards and apex posts for a track's apex zones. */
export function buildApexSignals(path, def, scene) {
  const group = new THREE.Group();
  group.name = 'ApexSignals';
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1c2036, roughness: 0.6, metalness: 0.4 });
  const boardFaceGeo = new THREE.PlaneGeometry(1.5, 2.1);
  const lampGeo = new THREE.CircleGeometry(0.42, 20);
  const apexTubeGeo = new THREE.CylinderGeometry(0.22, 0.22, 6.0, 8);
  const zones = [];
  const apexZones = (def.apexZones || []).map((z) => {
    const apexS = z.u * path.length;
    const turn = turnDirection(path, apexS + 6);
    // Inside of the turn: the left normal points left, so the inside is
    // on the side the track turns toward.
    const insideSign = turn >= 0 ? 1 : -1;
    return { name: z.name, apexS, boardS: [apexS - 45, apexS - 30, apexS - 15], insideSign };
  });
  for (const z of apexZones) {
    // Three boards strung along the approach, right-hand side.
    const boards = [];
    for (const bs of z.boardS) {
      const f = path.frameAt(bs);
      const board = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), postMat);
      post.position.y = 1.7;
      board.add(post);
      const face = new THREE.Mesh(
        boardFaceGeo,
        new THREE.MeshStandardMaterial({ color: 0x0d0f1e, roughness: 0.5 }),
      );
      face.position.y = 3.4;
      board.add(face);
      const lamp = new THREE.Mesh(
        lampGeo,
        new THREE.MeshBasicMaterial({ color: 0x330a0e, transparent: true, opacity: 0.95 }),
      );
      lamp.position.set(0, 3.55, 0.03);
      board.add(lamp);
      const lampGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          color: 0xff1f2e,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      lampGlow.scale.set(3.4, 3.4, 1);
      lampGlow.position.set(0, 3.55, 0.2);
      board.add(lampGlow);
      board.position.set(
        f.point.x + f.normal.x * BOARD_LATERAL,
        f.point.y,
        f.point.z + f.normal.z * BOARD_LATERAL,
      );
      board.rotation.y = Math.atan2(f.tangent.x, f.tangent.z) + Math.PI;
      group.add(board);
      boards.push({ lamp: lamp.material, glow: lampGlow.material });
    }
    // The apex post: a neon tube on the inside of the turn.
    const af = path.frameAt(z.apexS);
    const tubeMat = new THREE.MeshBasicMaterial({ color: 0xff1f2e });
    const tube = new THREE.Mesh(apexTubeGeo, tubeMat);
    tube.position.set(
      af.point.x + af.normal.x * z.insideSign * APEX_LATERAL,
      af.point.y + 3.0,
      af.point.z + af.normal.z * z.insideSign * APEX_LATERAL,
    );
    group.add(tube);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: 0xff1f2e,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    halo.scale.set(13, 13, 1);
    halo.position.copy(tube.position);
    group.add(halo);
    zones.push({ boards, tubeMat, haloMat: halo.material, apexS: z.apexS });
  }
  scene.add(group);
  return { group, zones };
}

/** Recolour the boards and posts from the live apex state (once a frame). */
export function updateApexSignals(signals, apex) {
  if (!signals || !apex) return;
  signals.zones.forEach((sz, i) => {
    const state = apex.zones[i];
    if (!state) return;
    const lit = state.lit || state.state !== 'idle';
    for (const b of sz.boards) {
      b.lamp.color.setHex(lit ? 0xff1f2e : 0x330a0e);
      b.glow.opacity = lit ? 0.85 : 0;
    }
    const green = state.apexGreen;
    sz.tubeMat.color.setHex(green ? 0x39ffa0 : 0xff1f2e);
    sz.haloMat.color.setHex(green ? 0x39ffa0 : 0xff1f2e);
    sz.haloMat.opacity = green ? 0.8 : 0.5;
  });
}

/** A soft radial glow texture, shared by the board lamps and apex halos. */
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
