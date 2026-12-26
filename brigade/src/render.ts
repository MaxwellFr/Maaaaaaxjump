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
  if (kind === 'chef') {
    part(g, cyl(0.42, 0.55, 0.85), 0xf4f1ea, 0, 0.5);
    part(g, box(0.5, 0.55, 0.08), 0xc0392b, 0, 0.45, 0.48);
    part(g, ball(0.36), 0xe8b58a, 0, 1.2);
    part(g, box(0.4, 0.09, 0.1), 0x5b3a21, 0, 1.11, 0.33);
    part(g, cyl(0.25, 0.25, 0.3), 0xffffff, 0, 1.6);
    part(g, ball(0.36), 0xffffff, 0, 1.86).scale.y = 0.7;
    eyes(g, 1.28, 0.32, 0.13, 0.05);
    const lid = part(g, cyl(0.45, 0.45, 0.1, 12), 0x9aa4ad, -0.6, 0.75, 0.3);
    lid.rotation.x = Math.PI / 2;
    part(g, ball(0.1), 0x333333, -0.6, 0.75, 0.4);
    part(g, cyl(0.07, 0.07, 0.7), 0x8a5a2b, 0.6, 0.85, 0.2).rotation.x = 0.7;
    part(g, ball(0.17), 0x8a5a2b, 0.6, 1.15, 0.45);
  } else if (kind === 'patissiere') {
    part(g, cone(0.52, 0.95), 0xf29bb4, 0, 0.5);
    part(g, ball(0.3), 0xc68863, 0, 1.12);
    part(g, ball(0.34), 0x4a2c1d, 0, 1.2, -0.1);
    part(g, ball(0.16), 0x4a2c1d, 0, 1.5, -0.2);
    part(g, cyl(0.3, 0.24, 0.16), 0xfff4e0, 0, 1.45);
    part(g, ball(0.08), 0xd63a4a, 0, 1.6);
    eyes(g, 1.15, 0.27, 0.11, 0.045);
    part(g, cone(0.17, 0.55), 0xfff4e0, 0.45, 0.75, 0.3).rotation.x = -Math.PI / 2;
  } else if (kind === 'tomate') {
    part(g, ball(0.45), 0xe0452f, 0, 0.45).scale.y = 0.85;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = part(g, cone(0.08, 0.32, 4), 0x3f8f3a, Math.sin(a) * 0.14, 0.86, Math.cos(a) * 0.14);
      leaf.rotation.set(Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2);
    }
    eyes(g, 0.52, 0.42, 0.15, 0.06, true);
  } else if (kind === 'brocoli') {
    part(g, cyl(0.28, 0.4, 0.75), 0x9bc46a, 0, 0.4);
    for (const [x, y, z, r] of [[0, 1.15, 0, 0.45], [-0.38, 0.95, 0, 0.32], [0.38, 0.95, 0, 0.32], [0, 0.98, -0.35, 0.32], [0, 0.98, 0.25, 0.25]])
      part(g, ball(r), 0x2f7d3a, x, y, z);
    eyes(g, 0.55, 0.34, 0.13, 0.055, true);
  } else {
    part(g, ball(1.05, 2), 0xa4548c, 0, 1.0).scale.y = 0.9;
    part(g, cone(0.35, 0.7), 0xc98bb5, 0, 2.15);
    part(g, cyl(0.55, 0.5, 0.25, 10), 0xf2c230, 0, 1.92);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(g, cone(0.11, 0.35, 4), 0xf2c230, Math.sin(a) * 0.48, 2.18, Math.cos(a) * 0.48);
    }
    eyes(g, 1.15, 1.0, 0.33, 0.12, true);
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

  // Cuisine : carrelage, plans de travail, marmites.
  const W = ARENA.x + 1, D = ARENA.z + 1;
  for (let x = -W; x < W; x += 1) {
    for (let z = -D; z < D; z += 1) {
      const tile = new THREE.Mesh(box(1, 0.2, 1), mat((Math.round(x + z) & 1) === 0 ? 0xe9dcc3 : 0xcdb99a));
      tile.position.set(x + 0.5, -0.1, z + 0.5);
      tile.receiveShadow = true;
      scene.add(tile);
    }
  }
  const counter = (w: number, d: number, x: number, z: number) => {
    part(scene, box(w, 0.8, d), 0x7a4f35, x, 0.4, z);
    part(scene, box(w + 0.1, 0.15, d + 0.1), 0xd9d4cc, x, 0.87, z);
  };
  counter(W * 2, 0.9, 0, -D - 0.5);
  for (const x of [-6, -2, 2.5, 6.5]) {
    part(scene, cyl(0.45, 0.4, 0.6, 10), 0x8d98a3, x, 1.25, -D - 0.5);
    part(scene, ball(0.12), 0x333333, x, 1.62, -D - 0.5);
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
      const n = fx.type === 'slam' ? 14 : 3;
      for (let i = 0; i < n; i++) {
        const mesh = new THREE.Mesh(sparkGeo, mat(fx.type === 'heal' ? 0x6dff8a : fx.type === 'slam' ? 0xa4548c : 0xffd23f));
        const spread = fx.type === 'slam' ? SLAM.radius * 1.6 : 1;
        mesh.position.set(fx.x + (Math.random() - 0.5) * spread, 0.6 + Math.random(), fx.z + (Math.random() - 0.5) * spread);
        scene.add(mesh);
        sparks.push({ mesh, life: 0.4 });
      }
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
  const height = (u: Unit) => (u.kind === 'oignon' ? 2.7 : u.kind === 'tomate' ? 1.2 : 2.1);

  return { resize, sync, toScreen, toGround, height };
}
