import * as THREE from 'three';
import { ARENA, DUNGEONS, ROOM_COUNT, SLAM, SPAN, STATS, isBoss } from './config.ts';
import type { Kind } from './config.ts';
import { cameraShift } from './sim.ts';
import type { State, Unit } from './sim.ts';
import type { ModelName, Models } from './models.ts';
import { THEMES } from './themes.ts';
import { makeDragon } from './dragon.ts';
import { LOOKS, buildBody } from './looks.ts';
import { ICONS } from './icons.ts';
import { createEmbers, createImpact } from './impact.ts';
import type { Gfx } from './gfx.ts';
import type { HeroKind } from './config.ts';
import type { Dragon } from './dragon.ts';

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
  dragon?: Dragon;
  skin: THREE.MeshStandardMaterial[];   // matières propres à l'acteur, pour l'éclair d'impact
  flash: number;
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });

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

export function createView(host: HTMLElement, renderer: THREE.WebGLRenderer, models: Models, gfx: Gfx) {

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(THEMES.cour.sky);
  scene.fog = new THREE.Fog(0x141826, 40, 75);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0x9db0f0, 0x2c2030, 0.95));
  const moon = new THREE.DirectionalLight(0xdfe6ff, 1.35);
  moon.position.set(-6, 14, 7);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
  scene.add(moon);
  // Contre-jour froid : il détache les silhouettes du sol.
  const rim = new THREE.DirectionalLight(0x7fb4ff, 1.3);
  rim.position.set(5, 6, -9);
  scene.add(rim, rim.target);
  const impact = createImpact(scene);
  const embers = createEmbers(scene);

  // Un seul donjon continu : quatre salles côte à côte, qui débordent largement de l'écran.
  const W = ARENA.x + 1, D = ARENA.z + 1;
  const LEFT = -36, RIGHT = SPAN * (ROOM_COUNT - 1) + 36;
  let theme = THEMES.cour;
  let world = new THREE.Group();
  let flames: THREE.Sprite[] = [];

  function prop(name: ModelName, x: number, z: number, opts: { width?: number; y?: number; ry?: number } = {}) {
    const o = models[name].scene.clone();
    const size = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    if (opts.width) o.scale.setScalar(opts.width / size.x);
    o.position.set(x, opts.y ?? 0, z);
    o.rotation.y = opts.ry ?? 0;
    o.traverse(m => { m.receiveShadow = true; m.castShadow = true; });
    if (opts.y === undefined) {
      const centre = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      o.position.x += x - centre.x;
      o.position.z += z - centre.z;
    }
    world.add(o);
    return o;
  }
  // Les héros occupent |z| <= 4,5 : un objet posé au sol reste au-delà.
  const aside = (z: number, width: number) => Math.sign(z) * Math.max(Math.abs(z), 4.9 + width / 2);

  // Dalles et murs répétés : un seul dessin par modèle, pour ménager le téléphone.
  function repeat(name: ModelName, width: number, places: { x: number; z: number; tint: THREE.Color }[], top?: number) {
    const source = models[name].scene.clone();
    const box = new THREE.Box3().setFromObject(source);
    const scale = width / box.getSize(new THREE.Vector3()).x;
    source.scale.setScalar(scale);
    source.updateMatrixWorld(true);
    // Pour une dalle, sa surface est à 0,15 au-dessus de sa base (les cailloux dépassent).
    const lift = top === undefined ? 0 : top - (box.min.y + 0.15) * scale;
    // Découpage en tronçons : ce qui est hors de l'écran n'est pas dessiné.
    const chunks = new Map<number, typeof places>();
    for (const p of places) {
      const key = Math.floor(p.x / 12);
      (chunks.get(key) ?? chunks.set(key, []).get(key)!).push(p);
    }
    source.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const part of chunks.values()) {
        const inst = new THREE.InstancedMesh(m.geometry, m.material, part.length);
        const matrix = new THREE.Matrix4();
        part.forEach((p, i) => {
          inst.setMatrixAt(i, matrix.makeTranslation(p.x, lift, p.z).multiply(m.matrixWorld));
          inst.setColorAt(i, p.tint);
        });
        inst.computeBoundingSphere();
        inst.receiveShadow = true;
        world.add(inst);
      }
    });
  }

  const glow = glowTexture();
  const sprite = (color: number, size: number) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    scene.add(s);
    return s;
  };

  // (Re)construit le donjon aux couleurs de son thème.
  function buildWorld() {
    scene.remove(world);
    world = new THREE.Group();
    scene.add(world);
    flames = [];
    const TILE = 3;
    const floorPlaces: { x: number; z: number; tint: THREE.Color }[] = [];
    const rockPlaces: typeof floorPlaces = [];
    for (let x = LEFT; x < RIGHT; x += TILE) {
      for (let j = -6; j < 6; j++) {
        const cx = x + TILE / 2, cz = j * TILE + TILE / 2;
        const inside = Math.abs(cz) < D;
        const tint = new THREE.Color(theme.floor).multiplyScalar(inside ? 1 : 0.8);
        (!inside && Math.abs(Math.round(cx) * 7 + j * 13) % 5 === 0 ? rockPlaces : floorPlaces).push({ x: cx, z: cz, tint });
      }
    }
    repeat('floor', TILE, floorPlaces, 0);
    repeat('floorRocks', TILE, rockPlaces, -0.02);
    // Un fond de pierre comble les joints entre les dalles.
    const base = new THREE.Mesh(new THREE.PlaneGeometry(RIGHT - LEFT, 36), lambert(0x4a4852));
    base.rotation.x = -Math.PI / 2;
    base.position.set((LEFT + RIGHT) / 2, -0.08, 0);
    world.add(base);

    const walls: typeof floorPlaces = [], cracked: typeof floorPlaces = [];
    for (let x = LEFT, i = 0; x < RIGHT; x += 3, i++) {
      const broken = i % 5 === 2;
      const tint = new THREE.Color(theme.floor);
      (broken ? cracked : walls).push({ x: x + 1.5, z: -D - 0.5, tint });
    }
    repeat('wall', 3, walls);
    repeat('wallCracked', 3, cracked);

    // Ornements de chaque salle : [modèle, décalage x, z, largeur, hauteur].
    // Même style partout, éléments différents ; la salle du boss est la plus chargée.
    type Item = [ModelName, number, number, number, number?];
    const banner = (name: ModelName, x: number): Item => [name, x, -D, 1.3, 0.5];
    const ROOMS: Item[][] = [
      // La cour : des bannières.
      [banner('bannerBlue', -7.5), banner('bannerRed', -4.5), banner('bannerBlue', -1.5), banner('bannerBlue', 4.5), banner('bannerRed', 7.5),
        ['crates', -8.6, -4.6, 1.3], ['barrel', 8.6, -4.6, 1.1]],
      // La réserve : tonneaux et caisses.
      [banner('bannerBlue', -3), banner('bannerBlue', 3),
        ['barrel', -8, -4.8, 1.2], ['barrel', -6.7, -5, 1.2], ['barrel', -7.4, -3.9, 1], ['crates', -2, -4.8, 1.5], ['crates', 6, -4.8, 1.6],
        ['barrel', 7.8, -4.7, 1.2], ['crates', -7.5, 5.8, 1.5], ['barrel', 8, 5.8, 1.2]],
      // La salle effondrée : piliers et éboulis.
      [['pillar', -6, -5.2, 1.2], ['pillar', -1.5, -5.2, 1.2], ['pillar', 3, -5.2, 1.2], ['pillar', 7.5, -5.2, 1.2],
        ['rubble', -8.2, -4.2, 2], ['rubble', 0.8, -4.6, 1.6], ['rubble', 8.2, 5.7, 2.4], ['rubble', -7.8, 5.9, 1.8]],
      // L'antre du dragon : trésor amassé, bannières rouges et ruines.
      [banner('bannerRed', -7.5), banner('bannerRed', -4.5), banner('bannerRed', -1.5), banner('bannerRed', 1.5), banner('bannerRed', 4.5), banner('bannerRed', 7.5),
        ['pillar', -9, -4.9, 1.3], ['pillar', -3, -5.2, 1.2], ['pillar', 3, -5.2, 1.2], ['pillar', 9, -4.9, 1.3],
        ['chest', -7.2, -4.4, 1.5], ['chest', -5.4, -5, 1.2], ['chest', 5.4, -5, 1.3], ['chest', 7.2, -4.3, 1.7], ['chest', 0, -5.1, 1.4],
        ['rubble', -8.8, -2.6, 2.2], ['rubble', 10.4, -1.5, 2.6], ['rubble', 10.6, 2.6, 2.4],
        ['chest', 8.6, 5.6, 1.6], ['chest', -8.6, 5.6, 1.5], ['barrel', -6.8, 6, 1.2], ['crates', 6.6, 6, 1.4]],
    ];
    ROOMS.forEach((items, i) => {
      for (const [model, x, z, width, y] of items) {
        // Au-delà de x = ±9,5 on est hors de l'arène : rien à dégager.
        prop(model, i * SPAN + x, y === undefined && Math.abs(x) <= 9.5 ? aside(z, width) : z, { width, y });
      }
    });
    // Passages entre les salles, et fermeture aux deux bouts du donjon.
    for (let i = -1; i < ROOM_COUNT; i++) {
      const x = i * SPAN + SPAN / 2;
      for (const z of [-1, 1]) prop('pillar', x, aside(z, 1.2), { width: 1.2 });
      prop('barrel', x - 0.9, aside(1, 1.1) + 0.4, { width: 1.1 });
      prop('crates', x + 1, aside(-1, 1.3), { width: 1.3 });
    }
    // Entrée : des rochers de part et d'autre, le chemin reste libre.
    for (const z of [-1, 1]) prop('rubble', -12.5, aside(z, 2.8), { width: 2.8 });
    // Fond de l'antre : un éboulis ferme le donjon.
    for (const z of [-3.4, -0.6, 2.4]) prop('rubble', RIGHT - 36 + 13, z, { width: 2.8, ry: z });

    const TORCHES = [[-6, 0, 6], [-6, 0, 6], [-6, 0, 6], [-9, -6, -3, 0, 3, 6, 9]];
    TORCHES.forEach((xs, i) => {
      for (const x of xs) {
        prop('torch', i * SPAN + x, -D, { width: 0.45, y: 1.1 });
        const flame = sprite(theme.flame, 1.3);
        flame.position.set(i * SPAN + x, 2.3, -D + 0.45);
        world.add(flame);
        flames.push(flame);
      }
    });
  }

  // Trois lumières seulement : elles accompagnent la caméra.
  const lights = [-6, 0, 6].map(x => {
    const light = new THREE.PointLight(theme.flame, 14, 11, 1.8);
    light.position.set(x, 2.4, -D + 1);
    scene.add(light);
    return { light, x };
  });
  scene.add(moon.target);
  let dungeon = -1;
  function setDungeon(i: number) {
    if (i === dungeon) return;
    dungeon = i;
    theme = THEMES[DUNGEONS[i].theme];
    (scene.background as THREE.Color).set(theme.sky);
    scene.fog!.color.set(theme.sky);
    for (const { light } of lights) light.color.set(theme.flame);
    buildWorld();
  }

  let offset = 0;   // abscisse de la salle actuelle
  let focus = 0;    // abscisse regardée par la caméra
  const actors = new Map<number, Actor>();
  // Ombre douce sous chaque combattant.
  const blob = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,.65)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
  })();
  const blobShape = new THREE.PlaneGeometry(1, 1);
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
    const shadow = new THREE.Mesh(blobShape, blob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    shadow.scale.setScalar(STATS[u.kind].radius * 3.4);
    group.add(shadow);
    const actor: Actor = { skin: [], flash: 0, group, ring, playing: '', busy: 0, acted: 0, skill: 0, dead: 0, hero: u.hero };
    group.position.set(u.x + offset, 0, u.z);
    if (u.kind === 'dragon') {
      actor.dragon = makeDragon();
      actor.dragon.root.rotation.y = u.facing;
      group.add(actor.dragon.root);
      own(actor, actor.dragon.root);
      return actor;
    }
    const look = LOOKS[u.kind];
    if (look.glow) {
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: look.glow, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(5);
      halo.position.set(0, 1.8, -0.5);
      group.add(halo);
    }
    const gltf = models[look.model];
    const body = buildBody(u.kind, models);
    group.add(body);
    own(actor, body);
    actor.mixer = new THREE.AnimationMixer(body);
    actor.clips = gltf.animations;
    play(actor, 'Idle');
    // Chacun regarde déjà dans la bonne direction.
    body.rotation.y = u.facing;
    return actor;
  }

  // Chacun sa copie des matières : un coup n'illumine que sa victime.
  function own(a: Actor, root: THREE.Object3D) {
    const copies = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    root.traverse(o => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const source = m.material as THREE.MeshStandardMaterial;
      if (!source.emissive) return;
      let copy = copies.get(source);
      if (!copy) {
        copies.set(source, (copy = source.clone()));
        copy.userData.base = source.emissive.clone();
        a.skin.push(copy);
      }
      m.material = copy;
    });
  }
  const WHITE = new THREE.Color(0xffffff);
  function flashing(a: Actor, dt: number) {
    if (a.flash <= 0) return;
    a.flash = Math.max(0, a.flash - dt);
    const k = a.flash / FLASH;
    for (const m of a.skin) m.emissive.copy(m.userData.base).lerp(WHITE, k * 0.75);
    // Le choc écrase un instant la silhouette.
    if (!a.dead) a.group.scale.set(1 + k * 0.08, 1 - k * 0.1, 1 + k * 0.08);
  }
  const FLASH = 0.16;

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
  let freeze = 0;                 // arrêt sur image après un coup violent
  let intro = 0;                  // gros plan sur le boss qui se présente
  let presented: number | null = null;
  const INTRO = 2.2;
  let rage = 0, breathe = 0;
  const snout = new THREE.Vector3();
  const home = new THREE.Vector3();
  const sun = moon.position.clone();

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const elev = 0.85;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max(((ARENA.z + 1.1) * Math.sin(elev)) / tan, (ARENA.x + 0.6) / (tan * camera.aspect)) + 1.5;
    home.set(0, Math.sin(elev) * distance, Math.cos(elev) * distance);
    look(focus);
  }

  function look(x: number) {
    camera.position.set(x + home.x, home.y, home.z);
    camera.lookAt(x, 0, 0);
    camera.updateMatrixWorld();
  }

  function animate(a: Actor, u: Unit | undefined, moved: boolean, dt: number, time: number) {
    const look = u && u.kind !== 'dragon' ? LOOKS[u.kind] : undefined;
    a.busy = Math.max(0, a.busy - dt);
    if (a.dragon) {
      const attack = u && u.acted > 0 ? Math.sin((u.acted / 0.25) * Math.PI) : 0;
      a.dragon.update(time, attack, rage);
      if (u) {
        a.dragon.root.rotation.y = u.facing;
        // Souffle de feu à chaque attaque.
        if (u.acted > a.acted) breathe = 0.3;
        a.acted = u.acted;
      }
      if (breathe > 0) {
        breathe -= dt;
        a.dragon.mouth.getWorldPosition(snout);
        const facing = a.dragon.root.rotation.y;
        for (let i = 0; i < 2; i++) {
          const p = sprite(Math.random() < 0.5 ? 0xff5a1f : 0xffb02e, 0.5);
          p.position.copy(snout);
          const spread = facing + (Math.random() - 0.5) * 0.6;
          const velocity = new THREE.Vector3(Math.sin(spread) * 5, -2 - Math.random(), Math.cos(spread) * 5);
          particles.push({ s: p, v: velocity, life: 0.32, max: 0.32, size: 0.85 });
        }
      }
      return;
    }
    if (u && look && u.hp > 0) {
      if (u.skill > a.skill + 0.5 && look.skill) play(a, look.skill, { once: true, seconds: 0.7 });
      else if (u.acted > a.acted) play(a, look.attack, { once: true, seconds: 0.6 });
      else if (moved) play(a, 'Running_A');
      else if (a.busy === 0) play(a, 'Idle');
      const color = u.hero ? new THREE.Color(ICONS[u.kind as HeroKind].color).offsetHSL(0, 0.1, 0.25).getHex() : 0xff6a4a;
      if (u.skill > a.skill + 0.5) {
        impact.cast(u.x + offset, u.z, color);
        burst(u.x + offset, 0.2, u.z, color, 18, 1.4, 3.2, 0.45);
        shake = Math.max(shake, 0.18);
      } else if (u.acted > a.acted && STATS[u.kind].range < 1) impact.slash(u.x + offset, u.z, u.facing, color, isBoss(u.kind) ? 2 : 1);
      a.acted = u.acted;
      a.skill = u.skill;
      const body = a.group.getObjectByName('body')!;
      let turn = u.facing - body.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      body.rotation.y += turn * Math.min(1, dt * 14);
    }
  }

  function sync(s: State, selected: number | null, dt: number, time: number) {
    setDungeon(s.dungeon);
    offset = s.wave * SPAN;
    focus = offset + cameraShift(s);
    look(focus);
    moon.position.set(focus + sun.x, sun.y, sun.z);
    moon.target.position.set(focus, 0, 0);
    rage = s.slam ? Math.min(1, (1 - s.slam.t / SLAM.warning) * 1.4) : Math.max(0, rage - dt * 3);
    const seen = new Set<number>();
    for (const u of s.units) {
      seen.add(u.id);
      let a = actors.get(u.id);
      if (!a) actors.set(u.id, (a = makeActor(u)));
      if (a.dead && u.hp > 0) { a.dead = 0; a.playing = ''; a.mixer?.stopAllAction(); play(a, 'Idle'); }
      const moved = Math.hypot(u.x + offset - a.group.position.x, u.z - a.group.position.z) > 0.004;
      a.group.position.set(u.x + offset, 0, u.z);
      if (u.hp <= 0) {
        if (!a.dead) { play(a, 'Death_A', { once: true }); a.dead = 1; }
      } else animate(a, u, moved, dt, time);
      // Un boss entre en scène avant le premier échange.
      if (isBoss(u.kind) && presented !== u.id && s.phase === 'fight') { presented = u.id; intro = INTRO; }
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
        if (a.dragon) { // il s'effondre sur le flanc
          a.dragon.root.rotation.z = Math.min(1.35, a.dead * 1.6 - 1.6);
          a.group.scale.multiplyScalar(1 - dt * 0.25);
        }
        if (a.dead > 3.2 || a.hero) { scene.remove(a.group); actors.delete(id); continue; }
      }
      flashing(a, dt);
      a.mixer?.update(freeze > 0 ? dt * 0.1 : dt);
    }
    freeze = Math.max(0, freeze - dt);

    slam.visible = slamRing.visible = !!s.slam;
    if (s.slam) {
      slam.position.x = slamRing.position.x = s.slam.x + offset;
      slam.position.z = slamRing.position.z = s.slam.z;
      (slam.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.2 * Math.sin(time * 18);
      slam.scale.setScalar(Math.max(0.05, 1 - s.slam.t / SLAM.warning));
    }

    for (const raw of s.fx) {
      if (raw.type === 'ult') {
        for (const u of s.units) if (u.hero && u.hp > 0) impact.cast(u.x + offset, u.z, 0xffe08a);
        impact.shockwave(focus, 0, 0xffe08a, 11, 0.8);
        shake = Math.max(shake, 0.4);
        continue;
      }
      const fx = { ...raw, x: raw.x + offset, tx: (raw.tx ?? 0) + offset };
      if (fx.type === 'bolt') {
        const b = sprite(fx.color!, 0.8);
        bolts.push({ s: b, color: fx.color!, from: new THREE.Vector3(fx.x, 1.2, fx.z), to: new THREE.Vector3(fx.tx, 0.9, fx.tz), t: 0 });
      } else if (fx.type === 'fire') {
        const m = sprite(0xff6a1f, 1.6);
        meteors.push({ s: m, x: fx.x, z: fx.z, t: 0 });
      } else if (fx.type === 'burst') burst(fx.x, 0.5, fx.z, fx.color!, 14, 1.2, 2.4, 0.5);
      else if (fx.type === 'heal') burst(fx.x, 0.3, fx.z, 0x5dff86, 7, 1, 2.2, 0.35);
      else if (fx.type === 'slam') { burst(fx.x, 0.3, fx.z, 0xff5a1f, 36, SLAM.radius * 1.5, 3.5, 0.9); shake = 0.45; }
      else {
        const big = (fx.amount ?? 0) >= 45;
        burst(fx.x, 0.9, fx.z, 0xffd27a, big ? 14 : 6, 0.4, big ? 2.8 : 1.6, big ? 0.42 : 0.3);
        // La victime est l'acteur le plus proche du point d'impact.
        let victim: Actor | undefined, best = 0.6;
        for (const a of actors.values()) {
          const d = Math.hypot(a.group.position.x - fx.x, a.group.position.z - fx.z);
          if (d < best) { best = d; victim = a; }
        }
        if (victim) victim.flash = FLASH;
        if (big) { impact.shockwave(fx.x, fx.z, 0xffc86a, 1.7, 0.3); shake = Math.max(shake, 0.16); freeze = 0.07; }
      }
      if (fx.type === 'slam') impact.shockwave(fx.x, fx.z, 0xff6a2a, SLAM.radius * 1.5);
      if (fx.type === 'burst') impact.shockwave(fx.x, fx.z, fx.color!, 1.5);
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

    flames.forEach((f, i) => f.scale.setScalar(1.3 + Math.sin(time * 13 + i * 2.1) * 0.12 + Math.sin(time * 7.3 + i) * 0.1));
    lights.forEach(({ light, x }, i) => {
      light.position.x = focus + x;
      light.intensity = (s.wave === ROOM_COUNT - 1 ? 19 : 14) + Math.sin(time * 13 + i * 2.1) * 2.2 + Math.sin(time * 7.3 + i) * 1.8;
    });
    impact.update(dt);
    embers.update(focus, time, theme.flame, gfx.high);
    rim.position.set(focus + 5, 6, -9);
    rim.target.position.set(focus, 0, 0);
    if (intro > 0) {
      intro = Math.max(0, intro - dt);
      const boss = s.units.find(u => isBoss(u.kind));
      if (boss) {
        // Approche, pause sur le boss, retour.
        const t = 1 - intro / INTRO;
        const k = Math.min(1, t / 0.3, (1 - t) / 0.25);
        const ease = k * k * (3 - 2 * k);
        const to = new THREE.Vector3(boss.x + offset, 1.5, boss.z);
        camera.position.lerp(home.clone().multiplyScalar(0.48).add(to), ease);
        camera.lookAt(new THREE.Vector3(focus, 0, 0).lerp(to, ease));
        camera.updateMatrixWorld();
      }
    }
    shake = Math.max(0, shake - dt);
    if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    gfx.draw(scene, camera, 0.6);
  }

  const v = new THREE.Vector3();
  function toScreen(x: number, y: number, z: number) {
    v.set(x + offset, y, z).project(camera);
    return { x: ((v.x + 1) / 2) * host.clientWidth, y: ((1 - v.y) / 2) * host.clientHeight };
  }
  const ray = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function toGround(px: number, py: number) {
    ray.setFromCamera(new THREE.Vector2((px / host.clientWidth) * 2 - 1, 1 - (py / host.clientHeight) * 2), camera);
    const hit = ray.ray.intersectPlane(floorPlane, new THREE.Vector3());
    if (hit) hit.x -= offset; // coordonnées de la salle actuelle
    return hit;
  }
  const height = (u: Unit) => (u.kind === 'dragon' ? 4 : LOOKS[u.kind].height);

  function reset() {
    for (const a of actors.values()) scene.remove(a.group);
    actors.clear();
    offset = focus = 0;
    impact.clear();
    intro = freeze = 0;
    presented = null;
  }

  // Le combat attend pendant le gros plan et l'arrêt sur image.
  const held = () => intro > 0 || freeze > 0;
  return { resize, sync, reset, toScreen, toGround, height, held, introducing: () => intro > 0 };
}
