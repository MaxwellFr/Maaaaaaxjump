// La carte d'un chapitre en 3D : six îles hexagonales, avec les mêmes décors que le village.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { LEVELS } from './config.ts';
import type { HeroKind } from './config.ts';
import { LOOKS, buildBody } from './looks.ts';
import { makeDragon } from './dragon.ts';
import type { Gfx } from './gfx.ts';
import type { ModelName, Models } from './models.ts';

export interface MapView {
  chapter: number;
  unlocked: boolean[];      // par niveau
  chest: boolean;           // trésor obtenu
  current: number;          // niveau sélectionné
  party: HeroKind[];
}

// Cinq niveaux puis le trésor, en zigzag.
const SPOTS: [number, number][] = [[-6.6, 0], [-3.3, -2.1], [-3.3, 2.1], [0, 0], [3.4, -2.1], [3.4, 2.1]];
type Prop = [ModelName, number, number, number, number?];   // modèle, x, z, taille, rotation
const DECOR: Prop[][][] = [
  [ // repaire de Vharn : campagne verte puis montagne
    [['village_home_A', -0.5, -0.6, 1], ['village_trees_A_large', 0.8, -0.3, 0.9], ['village_tree_single_A', -1, 0.5, 0.5]],
    [['map_tower', 0.3, -0.7, 0.8], ['map_trees', -0.8, -0.4, 0.9], ['village_home_B', 0.9, 0.2, 0.7, -0.5]],
    [['map_windmill', -0.5, -0.6, 1], ['map_trees', 0.8, -0.5, 0.8], ['village_tree_single_A', 0.9, 0.6, 0.5]],
    [['village_barracks', -0.2, -0.7, 1.1], ['map_tent', 0.9, 0, 0.7], ['village_trees_A_large', -0.9, 0.2, 0.7]],
    [['map_peaks', -0.3, -0.7, 1.7], ['map_rock', 1, 0.4, 0.4], ['map_rock', -1, 0.6, 0.3, 2]],
  ],
  [ // crypte : pierre et ruines
    [['village_church', -0.3, -0.7, 0.9], ['map_rock', 0.9, -0.2, 0.5], ['map_rock', -0.9, 0.4, 0.4, 1]],
    [['map_mountain', 0.3, -0.8, 1.2], ['village_church', -0.8, -0.1, 0.6], ['map_rock', 0.9, 0.4, 0.4]],
    [['map_tower', -0.5, -0.6, 0.8], ['map_rock', 0.7, -0.6, 0.7, 2], ['map_tent', 0.9, 0.3, 0.6]],
    [['village_castle', -0.2, -0.7, 1.2], ['map_rock', 1, 0.1, 0.4], ['map_rock', -1, 0.3, 0.5, 4]],
    [['map_mountain', -0.7, -0.7, 1.3], ['map_mountain', 0.8, -0.7, 1.1, 2], ['map_rock', 0, -0.9, 0.7]],
  ],
];
const SKY = [{ sky: 0x8fd0f0, sea: 0x2f8fc4, tint: 0xffffff, grass: 0xb4f0a0 }, { sky: 0x39435e, sea: 0x1d3447, tint: 0x9fc4c0, grass: 0x8fb0b8 }];

export function createWorld(host: HTMLElement, models: Models, gfx: Gfx) {
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0x8fd0f0, 30, 60);
  scene.fog = fog;
  scene.background = new THREE.Color(0x8fd0f0);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x4a7a8a, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2);
  sun.position.set(-7, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 9, bottom: -9 });
  scene.add(sun);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), new THREE.MeshLambertMaterial({ color: 0x2f8fc4 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.25;
  sea.receiveShadow = true;
  scene.add(sea);

  const marker = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.02, 6), new THREE.MeshBasicMaterial({ color: 0x8dff5a, transparent: true }));
  marker.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  scene.add(marker);

  let world = new THREE.Group(), key = '';
  let mixers: THREE.AnimationMixer[] = [], clouds: THREE.Object3D[] = [];
  let dragon: ReturnType<typeof makeDragon> | undefined;
  const top = [0, 0, 0, 0, 0, 0];

  function place(name: ModelName, x: number, y: number, z: number, size: number, ry = 0, tint?: number) {
    const o = clone(models[name].scene);
    const box = new THREE.Box3().setFromObject(o);
    const span = box.getSize(new THREE.Vector3());
    const s = size / Math.max(span.x, span.z);
    o.scale.setScalar(s);
    o.position.set(x, y - box.min.y * s, z);
    o.rotation.y = ry;
    o.traverse(n => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      if (tint !== undefined) {
        const own = (m.material as THREE.MeshStandardMaterial).clone();
        own.color.multiply(new THREE.Color(tint));
        m.material = own;
      }
    });
    world.add(o);
    return o;
  }

  function animated(kind: HeroKind | 'liche', x: number, y: number, z: number, scale: number, clip: string) {
    const body = buildBody(kind, models);
    body.scale.multiplyScalar(scale);
    body.position.set(x, y, z);
    world.add(body);
    const mixer = new THREE.AnimationMixer(body);
    mixer.clipAction(THREE.AnimationClip.findByName(models[LOOKS[kind].model].animations, clip)!).play();
    mixer.update(Math.random());
    mixers.push(mixer);
  }

  function build(view: MapView) {
    const next = JSON.stringify(view);
    if (next === key) return;
    key = next;
    scene.remove(world);
    world = new THREE.Group();
    scene.add(world);
    mixers = [];
    clouds = [];
    dragon = undefined;

    const { sky, sea: water, tint, grass } = SKY[view.chapter];
    (scene.background as THREE.Color).set(sky);
    fog.color.set(sky);
    (sea.material as THREE.MeshLambertMaterial).color.set(water);

    SPOTS.forEach(([x, z], i) => {
      const isChest = i === LEVELS.length;
      const open = isChest ? view.chest : view.unlocked[i];
      const shade = open ? tint : 0x6a6f86;
      const hex = place('map_hex', x, -0.45, z, 3.3, 0, open ? grass : shade);
      top[i] = new THREE.Box3().setFromObject(hex).max.y;
      if (isChest) place('chest', x, top[i], z, 1.3, -0.3, open ? undefined : shade);
      else for (const [name, dx, dz, size, ry] of DECOR[view.chapter][i]) place(name, x + dx, top[i], z + dz, size, ry ?? 0, open ? undefined : shade);
    });

    // Chemin de pierres entre les niveaux.
    const dot = new THREE.CylinderGeometry(0.13, 0.15, 0.12, 10);
    const lit = new THREE.MeshLambertMaterial({ color: 0xffd76a }), dim = new THREE.MeshLambertMaterial({ color: 0x8b8fa3 });
    for (let i = 0; i < LEVELS.length; i++) {
      const [ax, az] = SPOTS[i], [bx, bz] = SPOTS[i + 1];
      for (const t of [0.42, 0.5, 0.58]) {
        const stone = new THREE.Mesh(dot, (i + 1 < LEVELS.length ? view.unlocked[i + 1] : view.chest) ? lit : dim);
        stone.position.set(ax + (bx - ax) * t, -0.15, az + (bz - az) * t);
        world.add(stone);
      }
    }

    // Le boss veille sur le dernier niveau, le groupe campe sur le niveau choisi.
    const [bx, bz] = SPOTS[LEVELS.length - 1], by = top[LEVELS.length - 1];
    if (view.chapter === 0) {
      dragon = makeDragon();
      dragon.root.scale.setScalar(0.42);
      dragon.root.position.set(bx + 0.25, by, bz + 0.15);
      dragon.root.rotation.y = -0.6;
      world.add(dragon.root);
    } else animated('liche', bx, by, bz, 0.55, 'Idle');
    const [px, pz] = SPOTS[view.current], here = view.current === LEVELS.length - 1 ? 1.1 : 0;
    view.party.forEach((kind, i) => animated(kind, px - 0.9 + i * 0.5 - here * 0.3, top[view.current], pz + 0.65 + (i % 2) * 0.22 + here * 0.25, 0.46, 'Idle'));
    marker.position.set(px, -0.18, pz);

    for (const [x, z, s] of [[-10, -4, 2.6], [8, -5, 3.2], [9.5, 3, 2], [-9, 4.5, 1.8], [1, -6, 2.4]])
      clouds.push(place('map_cloud', x, 1.4, z, s));
  }

  function resize() {
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    const tan = Math.tan((camera.fov * Math.PI) / 360), elev = 0.82;
    const distance = Math.max(5.1 / tan, 8 / (tan * camera.aspect)) + 1;
    camera.position.set(-1.6, Math.sin(elev) * distance, Math.cos(elev) * distance + 0.2);
    camera.lookAt(-1.6, 0, 0.2);
    camera.updateMatrixWorld();
  }

  const v = new THREE.Vector3();
  // Point d'écran sous une île : c'est là que se pose son étiquette.
  function anchor(i: number) {
    const [x, z] = SPOTS[i];
    v.set(x, top[i], z + 1.05).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
  }

  function render(dt: number, time: number) {
    for (const m of mixers) m.update(dt);
    dragon?.update(time, 0, 0);
    clouds.forEach((c, i) => (c.position.x += Math.sin(time * 0.15 + i) * dt * 0.15));
    (marker.material as THREE.MeshBasicMaterial).opacity = 0.65 + 0.35 * Math.sin(time * 4);
    gfx.draw(scene, camera, 0.22);
  }

  return { build, resize, anchor, render };
}
export type World = ReturnType<typeof createWorld>;
