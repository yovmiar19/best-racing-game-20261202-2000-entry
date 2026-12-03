// SHIBUYA DRIFT — low-poly car silhouettes, one parametric builder per spec.
// Each car is built from boxes, wedges and cylinders only: a body, a sloped
// nose, a cabin, a wing, four wheels, a tail-light bar, headlights and a
// coloured underglow plane. Silhouettes differ by the spec's proportions.
import * as THREE from 'three';

/** Build a car model group from its spec. Forward is -Z... no: forward is +Z
 *  in local space; the game rotates the group to face the track tangent. */
export function buildCarModel(spec) {
  const g = new THREE.Group();
  g.name = `Car_${spec.id}`;
  const L = spec.length;
  const W = spec.width;
  const H = spec.height;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.body,
    roughness: 0.35,
    metalness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accent,
    roughness: 0.4,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0e1424,
    roughness: 0.15,
    metalness: 0.8,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14151c, roughness: 0.8 });

  // Main body slab.
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H * 0.55, L * 0.72), bodyMat);
  body.position.set(0, H * 0.42, -L * 0.06);
  g.add(body);

  // Sloped nose wedge (a rotated box reads as a wedge at this scale).
  const noseLen = L * 0.22 * (0.5 + spec.nose);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, H * 0.3, noseLen), bodyMat);
  nose.position.set(0, H * 0.32, L * 0.36 + noseLen * 0.25);
  nose.rotation.x = -0.28 * spec.nose - 0.06;
  g.add(nose);

  // Bonnet accent: HOTARU's black bonnet, KAZE R's red centre stripe.
  if (spec.id === 'hotaru') {
    const bonnet = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.06, L * 0.3), accentMat);
    bonnet.position.set(0, H * 0.6, L * 0.28);
    bonnet.rotation.x = -0.2;
    g.add(bonnet);
  } else {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, L * 0.95), accentMat);
    stripe.position.set(0, H * 0.7, -L * 0.02);
    g.add(stripe);
  }

  // Cabin / roof. MAME-BOX is a tall upright box; RAIJIN's cab sits far back.
  // HOTARU is a short hatchback: a taller, stubbier cabin set further back,
  // so its roofline breaks away from KAZE R's long low wedge.
  const cabLen = spec.id === 'hotaru' ? L * 0.3 : L * (spec.roof > 0.8 ? 0.62 : 0.34);
  const cabH = spec.id === 'hotaru' ? H * 0.66 : H * (spec.roof > 0.8 ? 0.85 : 0.5);
  const cabZ = spec.id === 'raijin' ? -L * 0.2 : spec.id === 'hotaru' ? -L * 0.12 : -L * 0.08;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, cabH, cabLen), glassMat);
  cabin.position.set(0, H * 0.68 + cabH * 0.32, cabZ);
  g.add(cabin);
  if (spec.id === 'mame') {
    // White roof cap on the kei van.
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.08, cabLen + 0.05), accentMat);
    roof.position.set(0, H * 0.68 + cabH * 0.86, cabZ);
    g.add(roof);
  }
  if (spec.id === 'hotaru') {
    // Roof scoop: a low intake hump on the cabin roof, another
    // silhouette marker no other car carries.
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(W * 0.34, 0.16, 0.5), darkMat);
    scoop.position.set(0, H * 0.68 + cabH * 0.82 + 0.08, cabZ + cabLen * 0.1);
    g.add(scoop);
  }

  // Rear wing: KAZE R tall, RAIJIN low, MAME-BOX none. HOTARU gets a
  // swan-neck wing instead: two tall raked struts lift a narrow wing
  // plane clear above the roofline, so its silhouette reads at a glance
  // next to KAZE R's low wedge.
  if (spec.id === 'hotaru') {
    const deckY = H * 0.55;
    const neckH = 0.85;
    for (const sd of [-1, 1]) {
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.09, neckH, 0.1), darkMat);
      neck.position.set(sd * W * 0.28, deckY + neckH / 2, -L * 0.4);
      neck.rotation.x = -0.22;
      g.add(neck);
    }
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.06, 0.4), accentMat);
    wing.position.set(0, deckY + neckH + 0.05, -L * 0.44);
    g.add(wing);
    for (const sd of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.46), accentMat);
      plate.position.set(sd * W * 0.46, deckY + neckH + 0.05, -L * 0.44);
      g.add(plate);
    }
  } else if (spec.wing > 0) {
    const wingH = 0.28 + spec.wing * 0.35;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.07, 0.42), accentMat);
    wing.position.set(0, H * 0.55 + wingH, -L * 0.44);
    g.add(wing);
    for (const sd of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, wingH, 0.1), darkMat);
      strut.position.set(sd * W * 0.32, H * 0.55 + wingH / 2, -L * 0.44);
      g.add(strut);
    }
  }

  // Flared arches on HOTARU.
  if (spec.id === 'hotaru') {
    for (const sd of [-1, 1]) {
      for (const fz of [L * 0.3, -L * 0.34]) {
        const flare = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.7), accentMat);
        flare.position.set(sd * (W / 2 + 0.05), H * 0.32, fz);
        g.add(flare);
      }
    }
  }

  // Wheels.
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: spec.wheels, roughness: 0.9 });
  const hubMat = new THREE.MeshStandardMaterial({
    color: spec.wheelAccent,
    roughness: 0.35,
    metalness: 0.7,
  });
  const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 8);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const sd of [-1, 1]) {
    for (const fz of [L * 0.3, -L * 0.32]) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(sd * (W / 2 - 0.02), 0.36, fz);
      const hub = new THREE.Mesh(hubGeo, hubMat);
      hub.position.copy(wheel.position);
      g.add(wheel);
      g.add(hub);
      wheels.push(wheel);
    }
  }

  // Tail-light bar (emissive, in the car's own colour) + headlights.
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x330000,
    emissive: spec.trail,
    emissiveIntensity: 2.2,
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(W * 0.86, 0.14, 0.06), tailMat);
  tail.position.set(0, H * 0.52, -L * 0.44);
  g.add(tail);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    emissive: 0xfff2c0,
    emissiveIntensity: 1.6,
  });
  for (const sd of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), headMat);
    head.position.set(sd * W * 0.3, H * 0.42, L * 0.44);
    g.add(head);
  }

  // Underglow: a soft additive plane under the car, in the car's colour.
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 64;
  glowCanvas.height = 64;
  const gg = glowCanvas.getContext('2d');
  const grad = gg.createRadialGradient(32, 32, 2, 32, 32, 32);
  const css = `#${spec.underglow.toString(16).padStart(6, '0')}`;
  grad.addColorStop(0, css);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  gg.fillStyle = grad;
  gg.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.35, L * 1.05),
    new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.06;
  g.add(glow);

  // Fake blob shadow so the car sits on the road without shadow maps.
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 1.15, L * 1.08),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  // Taillight anchor points, for the light-trail ribbons (world space set by main).
  g.userData.tailLeft = new THREE.Vector3(-W * 0.32, H * 0.52, -L * 0.46);
  g.userData.tailRight = new THREE.Vector3(W * 0.32, H * 0.52, -L * 0.46);
  g.userData.wheels = wheels;
  g.userData.spec = spec;
  // The tail-light material: brake lights flare it brighter while braking.
  g.userData.tailMat = tailMat;
  g.userData.tailBase = 2.2; // the cruise emissive intensity to return to
  return g;
}
