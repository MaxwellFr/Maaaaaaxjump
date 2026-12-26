import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ARENA, SLAM, STATS } from './config.ts';
import type { Kind } from './config.ts';
import type { State, Unit } from './sim.ts';
import type { ModelName, Models } from './models.ts';

interface Look {
  model: ModelName;
  scale: number;
  attack: string;
  skill?: string;
  hide?: RegExp;
  weapon?: ModelName;
  ivory?: boolean;    // robe recolorée pour la prêtresse
  height: number;     // hauteur de la barre de vie
}

const LOOKS: Record<Exclude<Kind, 'dragon'>, Look> = {
  gardien:   { model: 'chevalier', scale: 0.9, attack: '1H_Melee_Attack_Slice_Diagonal', skill: 'Spellcast_Raise', height: 2.5 },
  pretresse: { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Hat|Wand|Spellbook/, ivory: true, height: 2.3 },
  mage:      { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Staff/, height: 2.7 },
  rodeuse:   { model: 'rodeuse', scale: 0.84, attack: '2H_Ranged_Shoot', skill: '2H_Ranged_Shoot', height: 2.3 },
  squelette: { model: 'squelette', scale: 0.72, attack: '1H_Melee_Attack_Chop', weapon: 'lame', height: 1.9 },
  brute:     { model: 'brute', scale: 1.05, attack: '1H_Melee_Attack_Chop', weapon: 'hache', height: 2.8 },
};

interface Actor {
  group: THREE.Group;
  ring: THREE.Mesh;
  mixer?: THREE.AnimationMixer;
  clips?: THREE.AnimationClip[];
  playing: string;
  busy: number;       // temps restant d'une animation à jouer en entier
  acted: number;
  skill: number;
  dead: number;
  hero: boolean;
  dragon?: { body: THREE.Object3D; wings: THREE.Object3D[] };
}

// Remplace les violets de la texture du mage par de l'ivoire.
function ivory(source: THREE.Texture): THREE.Texture {
  const img = source.image as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < data.data.length; i += 4) {
    c.setRGB(data.data[i] / 255, data.data[i + 1] / 255, data.data[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.s < 0.15) continue;
    if (hsl.h > 0.62 && hsl.h < 0.78) c.setHSL(0.12, 0.45, Math.min(0.93, 0.55 + hsl.l * 0.7), THREE.SRGBColorSpace);   // robe : ivoire
    else if (hsl.h > 0.85 && hsl.h < 0.97) c.setHSL(0.11, 0.85, Math.min(0.65, hsl.l + 0.15), THREE.SRGBColorSpace);    // galons : or
    else continue;
    c.getRGB(c, THREE.SRGBColorSpace);
    data.data[i] = c.r * 255; data.data[i + 1] = c.g * 255; data.data[i + 2] = c.b * 255;
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = source.flipY;
  tex.colorSpace = source.colorSpace;
  return tex;
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

function dragonModel() {
  const body = new THREE.Group();
  const wings: THREE.Object3D[] = [];
  const red = lambert(0x9c2b24), dark = lambert(0x561a1f), belly = lambert(0xd9a066), bone = lambert(0xe9dcc3);
  const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = body) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part(new THREE.IcosahedronGeometry(1, 1), red, 0, 1.05, -0.2).scale.set(1, 0.85, 1.3);
  part(new THREE.IcosahedronGeometry(0.65, 1), belly, 0, 0.85, 0.5);
  for (let i = 0; i < 3; i++) part(new THREE.IcosahedronGeometry(0.45 - i * 0.05, 0), red, 0, 1.5 + i * 0.32, 0.65 + i * 0.2);
  part(new THREE.BoxGeometry(0.75, 0.5, 0.95), red, 0, 2.4, 1.3);
  part(new THREE.BoxGeometry(0.55, 0.16, 0.7), belly, 0, 2.07, 1.42);
  for (const s of [-1, 1]) {
    part(new THREE.ConeGeometry(0.13, 0.75, 5), bone, s * 0.27, 2.85, 0.95).rotation.x = -0.8;
    part(new THREE.SphereGeometry(0.09), new THREE.MeshBasicMaterial({ color: 0xffd23f }), s * 0.25, 2.52, 1.76);
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.7, 1.6, -0.3);
    body.add(pivot);
    wings.push(pivot);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(1.2, 1.3); shape.lineTo(2.6, 1.0); shape.lineTo(1.9, 0.35);
    shape.lineTo(2.1, -0.4); shape.lineTo(1.2, -0.2); shape.lineTo(0.9, -0.75); shape.closePath();
    const membrane = part(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color: 0x7a2230, side: THREE.DoubleSide }), 0, 0, 0, pivot);
    membrane.scale.x = s;
    part(new THREE.CylinderGeometry(0.06, 0.09, 1.8, 5), dark, s * 0.6, 0.65, 0, pivot).rotation.z = -s * 0.75;
    for (const z of [0.6, -0.9]) {
      part(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 7), dark, s * 0.72, 0.3, z);
      for (const c of [-0.12, 0.12]) part(new THREE.ConeGeometry(0.06, 0.2, 4), bone, s * 0.72 + c, 0.08, z + 0.3).rotation.x = Math.PI / 2;
    }
  }
  for (let i = 0; i < 4; i++) part(new THREE.ConeGeometry(0.4 - i * 0.08, 0.7, 6), red, 0, 0.85 - i * 0.17, -1.55 - i * 0.45).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 4; i++) part(new THREE.ConeGeometry(0.12, 0.4, 4), bone, 0, 1.95 - i * 0.12, 0.15 - i * 0.42);
  return { body, wings };
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createView(host: HTMLElement, models: Models) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141826);
  scene.fog = new THREE.Fog(0x141826, 40, 75);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xb9c8ff, 0x3a2c28, 1.5));
  const moon = new THREE.DirectionalLight(0xdfe6ff, 1.8);
  moon.position.set(-6, 14, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
  scene.add(moon);

  // Décor : cour de donjon.
  const W = ARENA.x + 1, D = ARENA.z + 1;
  function prop(name: ModelName, x: number, z: number, opts: { width?: number; y?: number; ry?: number; parent?: THREE.Object3D; shadow?: boolean } = {}) {
    const o = models[name].scene.clone();
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    if (opts.width) o.scale.setScalar(opts.width / size.x);
    o.position.set(x, opts.y ?? 0, z);
    o.rotation.y = opts.ry ?? 0;
    o.traverse(m => { m.receiveShadow = true; m.castShadow = opts.shadow ?? true; });
    (opts.parent ?? scene).add(o);
    return o;
  }
  // Un fond de pierre comble les joints entre les dalles.
  const base = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), lambert(0x4a4852));
  base.rotation.x = -Math.PI / 2;
  base.position.y = -0.08;
  scene.add(base);
  const TILE = 3;
  const tiles: { material: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  for (let i = -4; i <= 3; i++) {
    for (let j = -3; j <= 2; j++) {
      const x = i * TILE + TILE / 2, z = j * TILE + TILE / 2;
      const inside = Math.abs(x) < W && Math.abs(z) < D;
      const tile = prop(!inside && (i * 7 + j * 5) % 3 === 0 ? 'floorRocks' : 'floor', x, z, { width: TILE, shadow: false });
      // Le dessus des dalles doit être à la hauteur zéro.
      tile.position.y = -new THREE.Box3().setFromObject(tile).max.y - (inside ? 0 : 0.03);
      tile.traverse(o => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const own = (m.material as THREE.MeshStandardMaterial).clone();
        if (!inside) own.color.multiplyScalar(0.55);
        m.material = own;
        tiles.push({ material: own, base: own.color.clone() });
      });
    }
  }
  const flames: { light: THREE.PointLight; sprite: THREE.Sprite; phase: number }[] = [];
  const glow = glowTexture();
  const sprite = (color: number, size: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    scene.add(s);
    return s;
  };
  for (const [i, x] of [-6, 0, 6].entries()) {
    prop('torch', x, -D, { width: 0.45, y: 1.1 });
    const flame = sprite(0xff9a2e, 1.3);
    flame.position.set(x, 2.3, -D + 0.45);
    const light = new THREE.PointLight(0xff8a33, 14, 11, 1.8);
    light.position.set(x, 2.4, -D + 1);
    scene.add(light);
    flames.push({ light, sprite: flame, phase: i * 2.1 });
  }

  // Un décor par salle : mur du fond, côtés et ambiance.
  type Item = [ModelName, number, number, number];   // modèle, x (ou décalage), z, largeur
  const PLACES: { sky: number; flame: number; floor: number; walls: ModelName[]; banners: Item[]; left: Item[]; right: Item[]; inner: Item[] }[] = [
    { sky: 0x141826, flame: 0xff8a33, floor: 0xffffff, walls: ['wall', 'wall', 'wallCracked', 'wall', 'wall', 'wallCracked', 'wall', 'wall'],
      banners: [['bannerBlue', -7.5, 0, 1.3], ['bannerRed', -4.5, 0, 1.3], ['bannerBlue', -1.5, 0, 1.3], ['bannerBlue', 4.5, 0, 1.3], ['bannerRed', 7.5, 0, 1.3]],
      left: [['barrel', 0.7, -1.6, 1.1], ['crates', 0.8, 1.2, 1.3]], right: [['barrel', 0.7, -1.6, 1.1], ['chest', 0.8, 1.2, 1.3]], inner: [] },
    { sky: 0x0b1416, flame: 0x4dffb0, floor: 0x8fb5a8, walls: ['wallCracked', 'wallCracked', 'wall', 'wallCracked', 'wallCracked', 'wall', 'wallCracked', 'wallCracked'],
      banners: [], left: [['rubble', 1.2, -2.5, 2], ['rubble', 1.4, 2, 2.4]], right: [['rubble', 1.2, 1, 2.2], ['rubble', 1.6, -2.8, 1.8]],
      inner: [['rubble', -7, -4.2, 1.6], ['rubble', 2, -4.4, 1.3]] },
    { sky: 0x1d1608, flame: 0xffd24a, floor: 0xf2d9a0, walls: ['wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall', 'wall'],
      banners: [['bannerRed', -4.5, 0, 1.3], ['bannerRed', -1.5, 0, 1.3], ['bannerRed', 1.5, 0, 1.3], ['bannerRed', 4.5, 0, 1.3]],
      left: [['chest', 0.8, -2, 1.5], ['barrel', 0.7, 0.3, 1.1], ['chest', 0.9, 2.3, 1.3]], right: [['crates', 0.8, -2, 1.3], ['chest', 0.8, 0.5, 1.6], ['barrel', 0.7, 2.6, 1.1]],
      inner: [['chest', -7.2, -4.1, 1.3], ['chest', 7.2, -4.1, 1.3]] },
    { sky: 0x2a0d0a, flame: 0xff3b1f, floor: 0xd98a72, walls: ['wallCracked', 'wall', 'wallCracked', 'wallCracked', 'wall', 'wallCracked', 'wall', 'wallCracked'],
      banners: [], left: [['rubble', 1.2, -1, 2.6], ['chest', 1, 2.5, 1.3]], right: [['rubble', 1.4, -2, 3], ['rubble', 1.1, 2.4, 2.4]],
      inner: [['chest', 6.6, -4, 1.4], ['rubble', -6.8, -4.2, 1.8]] },
  ];
  const stages = PLACES.map(place => {
    const root = new THREE.Group();
    scene.add(root);
    place.walls.forEach((model, i) => prop(model, (i - 4) * 3 + 1.5, -D - 0.5, { width: 3, parent: root }));
    for (const [model, x, , width] of place.banners) prop(model, x, -D, { width, y: 0.5, parent: root });
    for (const [model, x, z, width] of place.inner) prop(model, x, z, { width, parent: root });
    const sides = [place.left, place.right].map((items, i) => {
      const s = i === 0 ? -1 : 1;
      const g = new THREE.Group();
      root.add(g);
      for (const z of [-D + 0.3, D - 0.3]) prop('pillar', s * (W + 0.6), z, { width: 1.1, parent: g });
      for (const [model, x, z, width] of items) prop(model, s * (W + x), z, { width, parent: g, ry: -s * Math.PI / 2 });
      return g;
    });
    return { root, sides, place };
  });
  let stage = -1;
  let portrait = false;

  function setStage(i: number) {
    if (i === stage) return;
    stage = i;
    reset();
    const { place } = stages[i];
    stages.forEach((st, j) => (st.root.visible = j === i));
    (scene.background as THREE.Color).set(place.sky);
    scene.fog!.color.set(place.sky);
    for (const f of flames) {
      f.light.color.set(place.flame);
      (f.sprite.material as THREE.SpriteMaterial).color.set(place.flame);
    }
    for (const tile of tiles) tile.material.color.copy(tile.base).multiply(new THREE.Color(place.floor));
  }

  const actors = new Map<number, Actor>();
  let ivoryMap: THREE.Texture | undefined;
  const ringMesh = (r: number, color: number) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.84, r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  };

  function makeActor(u: Unit): Actor {
    const group = new THREE.Group();
    const ring = ringMesh(STATS[u.kind].radius + 0.2, u.hero ? 0x3fd0ff : 0xff5a3d);
    group.add(ring);
    scene.add(group);
    const actor: Actor = { group, ring, playing: '', busy: 0, acted: 0, skill: 0, dead: 0, hero: u.hero };
    group.position.set(u.x, 0, u.z);
    if (u.kind === 'dragon') {
      actor.dragon = dragonModel();
      actor.dragon.body.scale.setScalar(1.05);
      group.add(actor.dragon.body);
      return actor;
    }
    const look = LOOKS[u.kind];
    const gltf = models[look.model];
    const body = clone(gltf.scene);
    body.name = 'body';
    body.scale.setScalar(look.scale);
    body.traverse(o => {
      if (look.hide?.test(o.name)) o.visible = false;
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.frustumCulled = false;
      if (look.ivory) {
        const own = (m.material as THREE.MeshStandardMaterial).clone();
        own.map = ivoryMap ??= ivory(own.map!);
        m.material = own;
      }
    });
    if (look.weapon) {
      // Three.js retire les points des noms d'os : « handslot.r » devient « handslotr ».
      body.getObjectByName('handslotr')?.add(models[look.weapon].scene.clone());
    }
    group.add(body);
    actor.mixer = new THREE.AnimationMixer(body);
    actor.clips = gltf.animations;
    play(actor, 'Idle');
    // Chacun regarde déjà dans la bonne direction.
    body.rotation.y = u.facing;
    return actor;
  }

  function play(a: Actor, name: string, opts: { once?: boolean; seconds?: number } = {}) {
    if (!a.mixer || (a.playing === name && !opts.once)) return;
    const clip = THREE.AnimationClip.findByName(a.clips!, name);
    if (!clip) return;
    const action = a.mixer.clipAction(clip);
    const previous = a.playing ? a.mixer.clipAction(THREE.AnimationClip.findByName(a.clips!, a.playing)!) : undefined;
    action.reset();
    action.setLoop(opts.once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = !!opts.once;
    action.timeScale = opts.seconds ? clip.duration / opts.seconds : 1;
    action.play();
    if (previous && previous !== action) action.crossFadeFrom(previous, 0.12, false);
    a.playing = name;
    a.busy = opts.once ? opts.seconds ?? clip.duration : 0;
  }

  const slam = new THREE.Mesh(new THREE.CircleGeometry(SLAM.radius, 40), new THREE.MeshBasicMaterial({ color: 0xff3b1f, transparent: true, opacity: 0.4, depthWrite: false }));
  slam.rotation.x = -Math.PI / 2;
  slam.position.y = 0.05;
  const slamRing = ringMesh(SLAM.radius, 0xffd23f);
  scene.add(slam, slamRing);

  interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; size: number }
  const particles: Particle[] = [];
  function burst(x: number, y: number, z: number, color: number, n: number, spread: number, up: number, size: number) {
    for (let i = 0; i < n; i++) {
      const s = sprite(color, size);
      s.position.set(x + (Math.random() - 0.5) * spread, y + Math.random() * 0.5, z + (Math.random() - 0.5) * spread);
      const v = new THREE.Vector3((Math.random() - 0.5) * 2, up * (0.5 + Math.random()), (Math.random() - 0.5) * 2);
      const max = 0.35 + Math.random() * 0.3;
      particles.push({ s, v, life: max, max, size });
    }
  }
  const bolts: { s: THREE.Sprite; color: number; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  const meteors: { s: THREE.Sprite; x: number; z: number; t: number }[] = [];
  let shake = 0;
  const home = new THREE.Vector3();

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // En portrait, la caméra pivote : la longueur de l'arène devient verticale.
    portrait = h > w;
    for (const st of stages) st.sides[0].visible = !portrait;
    const yaw = portrait ? -Math.PI / 2 : 0;
    const elev = portrait ? 1.05 : 0.85;
    const halfV = (portrait ? ARENA.x : ARENA.z) + 1.8;
    const halfH = (portrait ? ARENA.z : ARENA.x) + 1;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max((halfV * Math.sin(elev)) / tan, halfH / (tan * camera.aspect)) + 2;
    camera.position.set(Math.sin(yaw) * Math.cos(elev) * distance, Math.sin(elev) * distance, Math.cos(yaw) * Math.cos(elev) * distance);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    home.copy(camera.position);
  }

  function animate(a: Actor, u: Unit | undefined, moved: boolean, dt: number, time: number) {
    const look = u && u.kind !== 'dragon' ? LOOKS[u.kind] : undefined;
    a.busy = Math.max(0, a.busy - dt);
    if (a.dragon) {
      const flap = Math.sin(time * 3) * 0.28;
      a.dragon.wings.forEach((w, i) => (w.rotation.z = (i === 0 ? -1 : 1) * flap));
      a.dragon.body.position.y = Math.sin(time * 3) * 0.06;
      a.dragon.body.position.z = u && u.acted > 0 ? Math.sin((u.acted / 0.25) * Math.PI) * 0.4 : 0;
      if (u) a.group.children[1].rotation.y = u.facing;
      return;
    }
    if (u && look && u.hp > 0) {
      if (u.skill > a.skill + 0.5 && look.skill) play(a, look.skill, { once: true, seconds: 0.7 });
      else if (u.acted > a.acted) play(a, look.attack, { once: true, seconds: 0.6 });
      else if (moved) play(a, 'Running_A');
      else if (a.busy === 0) play(a, 'Idle');
      a.acted = u.acted;
      a.skill = u.skill;
      const body = a.group.getObjectByName('body')!;
      let turn = u.facing - body.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      body.rotation.y += turn * Math.min(1, dt * 14);
    }
  }

  function sync(s: State, selected: number | null, dt: number, time: number) {
    setStage(s.wave);
    const seen = new Set<number>();
    for (const u of s.units) {
      seen.add(u.id);
      let a = actors.get(u.id);
      if (!a) actors.set(u.id, (a = makeActor(u)));
      if (a.dead && u.hp > 0) { a.dead = 0; a.playing = ''; a.mixer?.stopAllAction(); play(a, 'Idle'); }
      const moved = Math.hypot(u.x - a.group.position.x, u.z - a.group.position.z) > 0.004;
      a.group.position.set(u.x, 0, u.z);
      if (u.hp <= 0) {
        if (!a.dead) { play(a, 'Death_A', { once: true }); a.dead = 1; }
      } else animate(a, u, moved, dt, time);
      a.ring.visible = u.hp > 0;
      a.ring.scale.setScalar(u.id === selected ? 1.25 : 1);
      (a.ring.material as THREE.MeshBasicMaterial).opacity = u.id === selected ? 1 : 0.7;
    }
    // Les ennemis vaincus tombent, puis s'enfoncent dans le sol.
    for (const [id, a] of actors) {
      if (!seen.has(id)) {
        if (!a.dead) {
          a.dead = 1;
          a.ring.visible = false;
          play(a, 'Death_C_Skeletons', { once: true, seconds: 0.9 });
          if (a.dragon) burst(a.group.position.x, 1.2, a.group.position.z, 0xff6a1f, 50, 2.5, 3, 0.7);
          else burst(a.group.position.x, 0.6, a.group.position.z, 0x9fe8ff, 6, 0.6, 1.5, 0.35);
        }
        a.dead += dt;
        if (a.dead > 2) a.group.position.y -= dt * 0.8;
        if (a.dragon) a.group.scale.multiplyScalar(1 - dt * 0.6);
        if (a.dead > 3.2 || a.hero) { scene.remove(a.group); actors.delete(id); continue; }
      }
      a.mixer?.update(dt);
    }

    slam.visible = slamRing.visible = !!s.slam;
    if (s.slam) {
      slam.position.x = slamRing.position.x = s.slam.x;
      slam.position.z = slamRing.position.z = s.slam.z;
      (slam.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.2 * Math.sin(time * 18);
      slam.scale.setScalar(Math.max(0.05, 1 - s.slam.t / SLAM.warning));
    }

    for (const fx of s.fx) {
      if (fx.type === 'bolt') {
        const b = sprite(fx.color!, 0.8);
        bolts.push({ s: b, color: fx.color!, from: new THREE.Vector3(fx.x, 1.2, fx.z), to: new THREE.Vector3(fx.tx, 0.9, fx.tz), t: 0 });
      } else if (fx.type === 'fire') {
        const m = sprite(0xff6a1f, 1.6);
        meteors.push({ s: m, x: fx.x, z: fx.z, t: 0 });
      } else if (fx.type === 'heal') burst(fx.x, 0.3, fx.z, 0x5dff86, 7, 1, 2.2, 0.35);
      else if (fx.type === 'slam') { burst(fx.x, 0.3, fx.z, 0xff5a1f, 36, SLAM.radius * 1.5, 3.5, 0.9); shake = 0.45; }
      else burst(fx.x, 0.9, fx.z, 0xffd27a, 4, 0.4, 1.2, 0.3);
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.t += dt / 0.22;
      b.s.position.lerpVectors(b.from, b.to, Math.min(1, b.t));
      burst(b.s.position.x, b.s.position.y - 0.25, b.s.position.z, b.color, 1, 0.1, 0, 0.35);
      if (b.t >= 1) { scene.remove(b.s); b.s.material.dispose(); bolts.splice(i, 1); }
    }
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.t += dt / 0.3;
      m.s.position.set(m.x - (1 - m.t) * 2, 0.5 + (1 - m.t) * 7, m.z);
      burst(m.s.position.x, m.s.position.y, m.z, 0xffa02e, 1, 0.3, 0, 0.6);
      if (m.t >= 1) {
        burst(m.x, 0.4, m.z, 0xff5a1f, 14, 1.2, 2.5, 0.7);
        shake = Math.max(shake, 0.25);
        scene.remove(m.s); m.s.material.dispose(); meteors.splice(i, 1);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * Math.max(0.05, p.life / p.max));
      if (p.life <= 0) { scene.remove(p.s); p.s.material.dispose(); particles.splice(i, 1); }
    }

    for (const f of flames) {
      const flicker = Math.sin(time * 13 + f.phase) * 0.12 + Math.sin(time * 7.3 + f.phase) * 0.1;
      f.sprite.scale.setScalar(1.3 + flicker);
      f.light.intensity = 14 + flicker * 18;
    }
    shake = Math.max(0, shake - dt);
    camera.position.copy(home);
    if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    renderer.render(scene, camera);
  }

  const v = new THREE.Vector3();
  function toScreen(x: number, y: number, z: number) {
    v.set(x, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
  }
  const ray = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function toGround(px: number, py: number) {
    ray.setFromCamera(new THREE.Vector2((px / host.clientWidth) * 2 - 1, 1 - (py / host.clientHeight) * 2), camera);
    return ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
  }
  const height = (u: Unit) => (u.kind === 'dragon' ? 3.4 : LOOKS[u.kind].height);

  function reset() {
    for (const a of actors.values()) scene.remove(a.group);
    actors.clear();
  }

  return { resize, sync, reset: () => { reset(); stage = -1; }, toScreen, toGround, height };
}
