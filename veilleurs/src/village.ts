import * as THREE from 'three';
import type { Gfx } from './gfx.ts';
import type { ModelName, Models } from './models.ts';

// Le village : une vue fixe. Les bâtiments se touchent grâce à des étiquettes placées par-dessus.
export type Building = 'donjons' | 'heros' | 'forge' | 'taverne' | 'autel';

const PLOTS: Record<Building, { model: ModelName; x: number; z: number; size: number; top: number }> = {
  donjons: { model: 'village_castle', x: 0, z: -2.6, size: 4.6, top: 4.6 },
  heros:   { model: 'village_barracks', x: -5.4, z: -0.6, size: 3.2, top: 3 },
  forge:   { model: 'village_blacksmith', x: 5.4, z: -0.6, size: 3.2, top: 3 },
  taverne: { model: 'village_tavern', x: -3.4, z: 2.9, size: 2.7, top: 2.4 },
  autel:   { model: 'village_church', x: 3.4, z: 2.9, size: 2.5, top: 2.8 },
};

export function createVillage(host: HTMLElement, renderer: THREE.WebGLRenderer, models: Models, gfx: Gfx) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fc4e8);
  scene.fog = new THREE.Fog(0x8fc4e8, 35, 70);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x6a8a55, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2);
  sun.position.set(-8, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14 });
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), new THREE.MeshLambertMaterial({ color: 0x6fae4a }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const road = new THREE.MeshLambertMaterial({ color: 0xd9bd8a });
  for (const [x, z, w, d] of [[0, 1.2, 12, 0.9], [0, -0.2, 1, 2.6], [-3.4, 2, 0.8, 1.6], [3.4, 2, 0.8, 1.6]]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), road);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x, 0.02, z);
    strip.receiveShadow = true;
    scene.add(strip);
  }

  function place(name: ModelName, x: number, z: number, size: number, ry = 0) {
    const o = models[name].scene.clone();
    const box = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    o.scale.setScalar(size / Math.max(box.x, box.z));
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    o.traverse(m => { m.castShadow = true; m.receiveShadow = true; });
    scene.add(o);
    return o;
  }
  for (const p of Object.values(PLOTS)) place(p.model, p.x, p.z, p.size);
  place('village_home_A', -8.8, 2, 2.2, 0.6);
  place('village_home_B', 8.8, 2, 2.2, -0.6);
  place('village_well', 0, 3, 1.3);
  place('village_market', -8.6, -3.4, 2.4, 0.4);
  place('village_flag_blue', -1.9, 0.4, 0.5);
  place('village_flag_blue', 1.9, 0.4, 0.5);
  for (let i = 0; i < 9; i++) place('village_mountain_A_grass_trees', -24 + i * 6, -15 - (i % 3) * 2, 6, i * 2.1);
  for (const [x, z] of [[-11.5, -2], [11.5, -2], [-12, 4], [12, 4], [8.6, -4], [-4, -5.5], [4.5, -5.5], [-9, 6], [9.5, 6]])
    place('village_trees_A_large', x, z, 2.4, x);
  for (const [x, z] of [[-6.8, 4.5], [6.5, 4.8], [-1.6, 5], [2, 5.4], [-7.5, -1.8], [7.6, -2]])
    place('village_tree_single_A', x, z, 0.9, z);

  function resize() {
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    const tan = Math.tan((camera.fov * Math.PI) / 360), elev = 0.6;
    const distance = Math.max(6.9 / tan, 10 / (tan * camera.aspect)) + 2;
    camera.position.set(0, Math.sin(elev) * distance + 0.5, Math.cos(elev) * distance);
    camera.lookAt(0, 1.7, 0);
    camera.updateMatrixWorld();
  }

  const v = new THREE.Vector3();
  function anchor(b: Building) {
    const p = PLOTS[b];
    v.set(p.x, p.top, p.z).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
  }

  return { resize, anchor, render: () => gfx.draw(scene, camera, 0.2) };
}
