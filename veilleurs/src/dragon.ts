import * as THREE from 'three';

// Vharn le Cendré : modèle original en facettes. L'avant est vers +z.

const mat = (color: number, extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, pos = v(0, 0, 0)) {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Tube qui s'affine le long d'une courbe (cou, queue, cornes, os).
function limb(points: THREE.Vector3[], radii: number[], sides = 9, steps = 14) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(steps, false);
  const pos: number[] = [], index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = curve.getPointAt(t);
    const k = t * (radii.length - 1), a = Math.floor(k);
    const r = THREE.MathUtils.lerp(radii[a], radii[Math.min(a + 1, radii.length - 1)], k - a);
    for (let j = 0; j < sides; j++) {
      const angle = (j / sides) * Math.PI * 2;
      const p = c.clone()
        .addScaledVector(frames.normals[i], Math.cos(angle) * r)
        .addScaledVector(frames.binormals[i], Math.sin(angle) * r);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + ((j + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Piquants plantés le long d'une courbe.
function spikes(parent: THREE.Object3D, points: THREE.Vector3[], radii: number[], count: number, size: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const c = curve.getPointAt(t), dir = curve.getTangentAt(t);
    const up = v(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
    const k = t * (radii.length - 1), a = Math.floor(k);
    const r = THREE.MathUtils.lerp(radii[a], radii[Math.min(a + 1, radii.length - 1)], k - a);
    const s = size * (0.6 + Math.sin(t * Math.PI) * 0.6);
    const spike = add(parent, new THREE.ConeGeometry(s * 0.32, s, 4), material, c.clone().addScaledVector(up, r + s * 0.3));
    spike.quaternion.setFromUnitVectors(v(0, 1, 0), up.clone().addScaledVector(dir, -0.45).normalize());
  }
}

export interface Dragon {
  root: THREE.Group;
  mouth: THREE.Object3D;
  // attack : élan d'un coup (0 à 1) ; rage : se cabre avant son souffle (0 à 1)
  update(time: number, attack: number, rage: number): void;
}

export function makeDragon(): Dragon {
  const scale = mat(0x9e2a22), dark = mat(0x4a151b), belly = mat(0xd7a15c), bone = mat(0xeadfc4);
  const membrane = mat(0x6e1c2b, { side: THREE.DoubleSide, emissive: 0x2a0508 });
  const eye = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Tronc
  const trunk = [v(0, 1.05, -1.05), v(0, 1.15, -0.4), v(0, 1.35, 0.3), v(0, 1.55, 0.7)];
  const trunkR = [0.42, 0.82, 0.76, 0.42];
  add(body, limb(trunk, trunkR, 11), scale);
  add(body, limb(trunk.map(p => p.clone().add(v(0, -0.22, 0.1))), trunkR.map(r => r * 0.78), 9), belly);
  spikes(body, trunk, trunkR, 5, 0.42, dark);

  // Queue
  const tail = new THREE.Group();
  tail.position.set(0, 1.05, -1);
  body.add(tail);
  const tailPts = [v(0, 0, 0), v(0.1, -0.45, -0.75), v(0.45, -0.75, -1.5), v(0.25, -0.7, -2.25), v(-0.3, -0.45, -2.8)];
  const tailR = [0.44, 0.3, 0.2, 0.12, 0.04];
  add(tail, limb(tailPts, tailR, 9, 20), scale);
  spikes(tail, tailPts, tailR, 8, 0.3, dark);
  const tip = add(tail, new THREE.ConeGeometry(0.28, 0.6, 4), bone, v(-0.48, -0.36, -2.98));
  tip.rotation.set(-1.3, 0, 0.55);
  tip.scale.z = 0.35;

  // Cou et tête
  const neck = new THREE.Group();
  neck.position.set(0, 1.45, 0.55);
  body.add(neck);
  const neckPts = [v(0, 0, 0), v(0, 0.55, 0.38), v(0, 1.05, 0.38), v(0, 1.35, 0.72)];
  const neckR = [0.48, 0.3, 0.24, 0.24];
  add(neck, limb(neckPts, neckR, 9), scale);
  add(neck, limb(neckPts.map(p => p.clone().add(v(0, -0.06, 0.11))), neckR.map(r => r * 0.72), 7), belly);
  spikes(neck, neckPts, neckR, 5, 0.3, dark);

  const head = new THREE.Group();
  head.position.set(0, 1.4, 0.8);
  neck.add(head);
  add(head, limb([v(0, 0.05, -0.2), v(0, 0.12, 0.2), v(0, 0.04, 0.6), v(0, -0.02, 0.98)], [0.27, 0.36, 0.2, 0.11], 7, 9), scale);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0);
  head.add(jaw);
  add(jaw, limb([v(0, -0.04, 0), v(0, -0.12, 0.45), v(0, -0.12, 0.88)], [0.22, 0.14, 0.07], 6, 6), dark);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      add(head, new THREE.ConeGeometry(0.035, 0.14, 4), bone, v(s * (0.15 - i * 0.022), -0.13, 0.4 + i * 0.16)).rotation.x = Math.PI;
      add(jaw, new THREE.ConeGeometry(0.03, 0.11, 4), bone, v(s * (0.12 - i * 0.015), -0.03, 0.42 + i * 0.13));
    }
    add(head, new THREE.OctahedronGeometry(0.085), eye, v(s * 0.27, 0.2, 0.34));
    add(head, limb([v(s * 0.16, 0.3, 0.5), v(s * 0.34, 0.36, 0.25), v(s * 0.4, 0.3, 0)], [0.04, 0.11, 0.03], 5, 5), dark);
    add(head, limb([v(s * 0.2, 0.3, 0), v(s * 0.38, 0.66, -0.3), v(s * 0.42, 0.78, -0.75), v(s * 0.34, 0.95, -1.05)], [0.14, 0.1, 0.06, 0.01], 6, 10), bone);
    for (let i = 0; i < 2; i++) {
      const frill = add(head, new THREE.ConeGeometry(0.07, 0.42 - i * 0.1, 4), bone, v(s * (0.36 - i * 0.04), 0.02 - i * 0.14, -0.1));
      frill.rotation.set(-1.9, 0, -s * 0.5);
    }
    add(head, new THREE.OctahedronGeometry(0.045), dark, v(s * 0.07, 0.07, 0.99));
  }
  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.12, 0.95);
  head.add(mouth);
  const ember = add(head, new THREE.IcosahedronGeometry(0.14, 0), new THREE.MeshBasicMaterial({ color: 0xff7a1f }), v(0, -0.12, 0.55));

  // Ailes : os d'un bras, puis une membrane tendue entre les doigts.
  const wings = [-1, 1].map(s => {
    const wing = new THREE.Group();
    wing.position.set(s * 0.5, 1.85, 0.05);
    body.add(wing);
    const p = (x: number, y: number, z: number) => v(s * x, y, z);
    const root0 = p(0, 0, 0.1), elbow = p(0.85, 0.75, 0), wrist = p(1.6, 1.15, 0.15);
    const tips = [p(3.0, 1.0, -0.2), p(2.55, 0.05, -0.65), p(1.6, -0.45, -0.85), p(0.3, -0.6, -0.8)];
    add(wing, limb([root0, elbow, wrist], [0.19, 0.13, 0.1], 6, 8), scale);
    for (const t of tips.slice(0, 3)) add(wing, limb([wrist, wrist.clone().lerp(t, 0.55).add(v(0, 0.12, 0)), t], [0.08, 0.05, 0.015], 5, 6), scale);
    add(wing, new THREE.ConeGeometry(0.07, 0.34, 4), bone, wrist.clone().add(v(0, 0.2, 0.05)));
    const tri: number[] = [];
    const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => tri.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    for (let i = 0; i < tips.length - 1; i++) {
      const dip = tips[i].clone().lerp(tips[i + 1], 0.5).lerp(wrist, 0.22); // bord festonné
      push(wrist, tips[i], dip);
      push(wrist, dip, tips[i + 1]);
    }
    push(wrist, tips[3], elbow);
    push(elbow, tips[3], root0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
    geo.computeVertexNormals();
    add(wing, geo, membrane);
    return wing;
  });

  // Pattes
  for (const s of [-1, 1]) {
    for (const front of [true, false]) {
      const z = front ? 0.45 : -0.65;
      const hip = v(s * 0.55, 1.05, z);
      add(root, new THREE.IcosahedronGeometry(front ? 0.33 : 0.42, 0), scale, hip).scale.set(0.8, 1.15, 1);
      add(root, limb([hip, v(s * 0.82, 0.55, z + (front ? -0.12 : 0.22)), v(s * 0.8, 0.14, z + 0.05)], [0.24, 0.15, 0.12], 7, 8), scale);
      add(root, new THREE.BoxGeometry(0.34, 0.17, 0.42), dark, v(s * 0.8, 0.09, z + 0.16));
      for (const c of [-0.11, 0, 0.11]) add(root, new THREE.ConeGeometry(0.05, 0.22, 4), bone, v(s * 0.8 + c, 0.07, z + 0.45)).rotation.x = Math.PI / 2;
    }
  }

  function update(time: number, attack: number, rage: number) {
    const breath = Math.sin(time * 2.2);
    body.position.y = breath * 0.04;
    body.rotation.x = -rage * 0.28;
    body.position.z = attack * 0.25;
    neck.rotation.x = Math.sin(time * 1.7) * 0.05 + attack * 0.55 - rage * 0.35;
    neck.rotation.y = Math.sin(time * 0.9) * 0.14 * (1 - attack);
    head.rotation.x = Math.sin(time * 1.7 + 1) * 0.06 - attack * 0.25 + rage * 0.2;
    jaw.rotation.x = 0.08 + Math.max(0, breath) * 0.08 + attack * 0.55 + rage * 0.6;
    ember.scale.setScalar(Math.max(0.01, rage * 1.3 + attack * 0.8));
    tail.rotation.y = Math.sin(time * 1.4) * 0.28;
    wings.forEach((w, i) => {
      const s = i === 0 ? -1 : 1;
      w.rotation.z = s * (Math.sin(time * 2.2) * 0.16 + rage * 0.45 + attack * 0.15 - 0.1);
      w.rotation.y = s * (0.2 - rage * 0.2);
    });
  }
  update(0, 0, 0);
  return { root, mouth, update };
}
