import * as THREE from 'three';
import { ARENA, SLAM, STATS } from './config.ts';
import type { Kind } from './config.ts';
import type { State, Unit } from './sim.ts';

const mats = new Map<number, THREE.MeshLambertMaterial>();
const mat = (color: number) => {
  let m = mats.get(color);
  if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
  return m;
};

function part(g: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
const cyl = (top: number, bottom: number, h: number, n = 8) => new THREE.CylinderGeometry(top, bottom, h, n);
const cone = (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, n);

function eyes(g: THREE.Object3D, y: number, z: number, gap: number, size: number, angry = false) {
  for (const side of [-1, 1]) {
    part(g, ball(size), 0x1d1a1a, side * gap, y, z);
    if (angry) part(g, box(size * 3, size * 0.7, size), 0x1d1a1a, side * gap, y + size * 1.7, z).rotation.z = side * 0.5;
  }
}

// Modèles originaux faits de formes simples. L'avant est vers +z.
function build(kind: Kind): THREE.Group {
  const g = new THREE.Group();
  const head = (skin: number, y = 1.2) => part(g, ball(0.32), skin, 0, y);
  if (kind === 'gardien') {
    part(g, cyl(0.4, 0.5, 0.85), 0x8d9aab, 0, 0.5);
    part(g, box(0.45, 0.6, 0.08), 0x2f5fa8, 0, 0.5, 0.45);
    for (const s of [-1, 1]) part(g, ball(0.22, 0), 0xb9c4d2, s * 0.45, 0.95);
    head(0xe8b58a);
    part(g, cyl(0.26, 0.36, 0.28), 0xb9c4d2, 0, 1.45);
    part(g, box(0.08, 0.25, 0.45), 0xc0392b, 0, 1.68);
    eyes(g, 1.22, 0.3, 0.11, 0.045);
    part(g, box(0.12, 0.75, 0.6), 0x2f5fa8, -0.62, 0.7, 0.25);
    part(g, box(0.14, 0.18, 0.18), 0xf2c230, -0.62, 0.75, 0.27);
    part(g, box(0.09, 0.9, 0.16), 0xdfe6ee, 0.6, 1.15, 0.25);
    part(g, box(0.34, 0.08, 0.2), 0xf2c230, 0.6, 0.72, 0.25);
  } else if (kind === 'pretresse') {
    part(g, cone(0.52, 1.0), 0xf4f0e6, 0, 0.5);
    part(g, box(0.14, 0.75, 0.06), 0xf2c230, 0, 0.45, 0.34).rotation.x = -0.45;
    head(0xc68863, 1.14);
    part(g, ball(0.37), 0xf4f0e6, 0, 1.22, -0.12);
    eyes(g, 1.16, 0.29, 0.11, 0.045);
    part(g, cyl(0.05, 0.05, 1.5), 0x8a5a2b, 0.52, 0.8, 0.2);
    part(g, new THREE.TorusGeometry(0.19, 0.055, 6, 12), 0xf2c230, 0.52, 1.7, 0.2);
  } else if (kind === 'mage') {
    part(g, cone(0.52, 1.0), 0x4a3796, 0, 0.5);
    head(0xe8b58a, 1.12);
    part(g, cone(0.22, 0.55, 6), 0xdedbe8, 0, 0.82, 0.24).rotation.x = Math.PI;
    part(g, cyl(0.55, 0.55, 0.07, 10), 0x4a3796, 0, 1.36);
    part(g, cone(0.33, 0.8), 0x4a3796, 0, 1.78);
    eyes(g, 1.18, 0.29, 0.11, 0.045);
    part(g, cyl(0.05, 0.05, 1.5), 0x6b4423, 0.52, 0.8, 0.2);
    part(g, ball(0.17, 0), 0x8ae0ff, 0.52, 1.65, 0.2);
  } else if (kind === 'rodeuse') {
    part(g, cyl(0.3, 0.46, 0.85), 0x3f6b3a, 0, 0.5);
    part(g, box(0.5, 0.1, 0.55), 0x6b4423, 0, 0.55);
    head(0xe8b58a);
    part(g, cone(0.42, 0.6), 0x2d5230, 0, 1.5, -0.1).rotation.x = -0.25;
    eyes(g, 1.2, 0.29, 0.11, 0.045);
    const bow = part(g, new THREE.TorusGeometry(0.55, 0.045, 5, 12, Math.PI), 0x8a5a2b, 0.55, 0.85, 0.25);
    bow.rotation.set(0, -Math.PI / 2, -Math.PI / 2);
    part(g, cyl(0.12, 0.1, 0.6), 0x6b4423, -0.15, 1.0, -0.42).rotation.z = 0.4;
  } else if (kind === 'gobelin') {
    part(g, cyl(0.22, 0.34, 0.55), 0x7a5230, 0, 0.35);
    head(0x7fae3c, 0.85);
    for (const s of [-1, 1]) part(g, cone(0.11, 0.45, 4), 0x7fae3c, s * 0.42, 0.95).rotation.z = -s * 1.3;
    eyes(g, 0.9, 0.3, 0.12, 0.055, true);
    part(g, cone(0.08, 0.5, 4), 0xc9d1d9, 0.4, 0.6, 0.3).rotation.x = 1.2;
  } else if (kind === 'orc') {
    part(g, cyl(0.6, 0.42, 0.95), 0x4d3b2e, 0, 0.55);
    part(g, ball(0.38), 0x5d8a4a, 0, 1.3);
    for (const s of [-1, 1]) {
      part(g, ball(0.27, 0), 0x5d8a4a, s * 0.65, 0.95);
      part(g, cone(0.06, 0.22, 4), 0xf4f0e6, s * 0.14, 1.18, 0.36);
    }
    eyes(g, 1.38, 0.34, 0.13, 0.055, true);
    part(g, cyl(0.07, 0.07, 1.2), 0x6b4423, 0.72, 0.9, 0.25);
    part(g, box(0.1, 0.45, 0.55), 0x9aa4ad, 0.72, 1.4, 0.38);
  } else {
    part(g, ball(1, 1), 0x8c2f2a, 0, 0.9, -0.2).scale.set(1, 0.85, 1.2);
    part(g, ball(0.6, 1), 0xd9a066, 0, 0.7, 0.45);
    part(g, cyl(0.3, 0.45, 0.9), 0x8c2f2a, 0, 1.6, 0.6).rotation.x = 0.5;
    part(g, box(0.7, 0.55, 0.9), 0x8c2f2a, 0, 2.1, 1.0);
    for (const s of [-1, 1]) {
      part(g, cone(0.12, 0.6, 5), 0xe9dcc3, s * 0.25, 2.55, 0.75).rotation.x = -0.6;
      const wing = part(g, cone(0.85, 1.9, 3), 0x5e1f26, s * 1.35, 1.65, -0.4);
      wing.rotation.z = -s * 1.1;
      wing.scale.z = 0.15;
      for (const z of [0.5, -0.8]) part(g, cyl(0.2, 0.26, 0.5), 0x6d231f, s * 0.7, 0.25, z);
    }
    part(g, cone(0.35, 1.6, 6), 0x8c2f2a, 0, 0.6, -1.7).rotation.x = -1.75;
    for (const s of [-1, 1]) part(g, ball(0.09), 0xffd23f, s * 0.25, 2.25, 1.45);
  }
  return g;
}

export function createView(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2b2430);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x554455, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-6, 14, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
  scene.add(sun);

  // Ruines : dalles de pierre, herbe, remparts, torches.
  const W = ARENA.x + 1, D = ARENA.z + 1;
  const ground = new THREE.Mesh(box(60, 0.2, 60), mat(0x34492f));
  ground.position.y = -0.22;
  ground.receiveShadow = true;
  scene.add(ground);
  const stones = [0x8b877e, 0x7f7b73, 0x97928a];
  for (let x = -W; x < W; x += 1) {
    for (let z = -D; z < D; z += 1) {
      const tile = new THREE.Mesh(box(0.96, 0.2, 0.96), mat(stones[Math.abs(Math.floor(x * 7 + z * 13)) % 3]));
      tile.position.set(x + 0.5, -0.1, z + 0.5);
      tile.receiveShadow = true;
      scene.add(tile);
    }
  }
  for (let x = -W; x <= W; x += 1.2) part(scene, box(1.1, Math.round(x * 3) % 4 === 0 ? 1.7 : 1.2, 0.8), 0x6e6a66, x, 0.6, -D - 0.5);
  for (const x of [-7, -2.4, 2.4, 7]) {
    part(scene, cyl(0.3, 0.38, 2.2), 0x5c5955, x, 1.1, -D - 0.1);
    part(scene, cone(0.24, 0.55, 6), 0xffa62b, x, 2.5, -D - 0.1);
  }
  for (let i = 0; i < 26; i++) {
    const x = -15 + (i % 13) * 2.5;
    const z = i < 13 ? -D - 3 - (i % 3) : D + 3.5 + (i % 3);
    part(scene, cyl(0.15, 0.2, 0.6), 0x5b3a21, x, 0.3, z);
    part(scene, cone(0.8, 1.8, 6), 0x2f5c38, x, 1.4, z);
  }

  const meshes = new Map<number, THREE.Group>();
  const ring = (r: number, color: number) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.02;
    return m;
  };
  const slam = new THREE.Mesh(new THREE.CircleGeometry(SLAM.radius, 40), new THREE.MeshBasicMaterial({ color: 0xe5352b, transparent: true, opacity: 0.4 }));
  slam.rotation.x = -Math.PI / 2;
  slam.position.y = 0.03;
  scene.add(slam);
  const sparks: { mesh: THREE.Mesh; life: number }[] = [];
  const bolts: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  const sparkGeo = ball(0.14, 0);

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // En portrait, la caméra pivote : la longueur de l'arène devient verticale.
    const portrait = h > w;
    const yaw = portrait ? -Math.PI / 2 : 0;
    const elev = portrait ? 1.1 : 0.9;
    const halfV = (portrait ? ARENA.x : ARENA.z) + 1.8;
    const halfH = (portrait ? ARENA.z : ARENA.x) + 1;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max((halfV * Math.sin(elev)) / tan, halfH / (tan * camera.aspect)) + 2;
    camera.position.set(Math.sin(yaw) * Math.cos(elev) * distance, Math.sin(elev) * distance, Math.cos(yaw) * Math.cos(elev) * distance);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
  }

  function sync(s: State, selected: number | null, dt: number, time: number) {
    const seen = new Set<number>();
    for (const u of s.units) {
      seen.add(u.id);
      let g = meshes.get(u.id);
      if (!g) {
        g = new THREE.Group();
        const body = build(u.kind);
        body.name = 'body';
        g.add(body, ring(STATS[u.kind].radius + 0.25, u.hero ? 0x3fd0ff : 0xff6a4d));
        scene.add(g);
        meshes.set(u.id, g);
      }
      const moved = Math.hypot(u.x - g.position.x, u.z - g.position.z) > 0.005;
      g.position.set(u.x, 0, u.z);
      const body = g.getObjectByName('body')!;
      body.rotation.y = u.facing;
      body.position.y = moved ? Math.abs(Math.sin(time * 11 + u.id)) * 0.16 : 0;
      body.rotation.x = u.hp <= 0 ? -Math.PI / 2 : u.acted > 0 ? Math.sin((u.acted / 0.25) * Math.PI) * 0.35 : 0;
      if (u.hp <= 0) body.position.y = 0.3;
      g.children[1].scale.setScalar(u.id === selected ? 1.3 : 1);
      g.children[1].visible = u.hp > 0;
    }
    for (const [id, g] of meshes) if (!seen.has(id)) { scene.remove(g); meshes.delete(id); }

    slam.visible = !!s.slam;
    if (s.slam) {
      slam.position.x = s.slam.x;
      slam.position.z = s.slam.z;
      (slam.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.2 * Math.sin(time * 18);
    }
    for (const fx of s.fx) {
      if (fx.type === 'bolt') {
        const mesh = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: fx.color }));
        scene.add(mesh);
        bolts.push({ mesh, from: new THREE.Vector3(fx.x, 1.1, fx.z), to: new THREE.Vector3(fx.tx, 0.8, fx.tz), t: 0 });
        continue;
      }
      const big = fx.type === 'slam' || fx.type === 'fire';
      const n = fx.type === 'slam' ? 16 : big ? 8 : 3;
      for (let i = 0; i < n; i++) {
        const color = fx.type === 'heal' ? 0x6dff8a : big ? (i % 2 ? 0xff5a1f : 0xffb02e) : 0xffd23f;
        const mesh = new THREE.Mesh(sparkGeo, mat(color));
        const spread = fx.type === 'slam' ? SLAM.radius * 1.6 : 1;
        mesh.position.set(fx.x + (Math.random() - 0.5) * spread, 0.6 + Math.random(), fx.z + (Math.random() - 0.5) * spread);
        scene.add(mesh);
        sparks.push({ mesh, life: 0.4 });
      }
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.t += dt / 0.18;
      b.mesh.position.lerpVectors(b.from, b.to, Math.min(1, b.t));
      if (b.t >= 1) { scene.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); bolts.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life -= dt;
      p.mesh.position.y += dt * 2;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / 0.4));
      if (p.life <= 0) { scene.remove(p.mesh); sparks.splice(i, 1); }
    }
    renderer.render(scene, camera);
  }

  const v = new THREE.Vector3();
  function toScreen(x: number, y: number, z: number) {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
  }
  const ray = new THREE.Raycaster();
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function toGround(px: number, py: number) {
    ray.setFromCamera(new THREE.Vector2((px / host.clientWidth) * 2 - 1, 1 - (py / host.clientHeight) * 2), camera);
    return ray.ray.intersectPlane(floor, new THREE.Vector3());
  }
  const height = (u: Unit) => (u.kind === 'dragon' ? 3 : u.kind === 'gobelin' ? 1.4 : u.kind === 'mage' ? 2.4 : 2.1);

  return { resize, sync, toScreen, toGround, height };
}
