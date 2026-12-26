import { ARENA, DEFAULT_PARTY, DUNGEONS, POWER, SKILLS, SLAM, SPAN, STATS, TRAVEL, isBoss } from './config.ts';
import type { HeroKind, Kind, Stats } from './config.ts';

export type Order = { type: 'move'; x: number; z: number } | { type: 'target'; id: number } | null;

export interface Unit {
  id: number;
  kind: Kind;
  hero: boolean;
  x: number;
  z: number;
  hp: number;
  timer: number;      // temps avant la prochaine action
  skill: number;      // recharge de la compétence
  order: Order;
  facing: number;
  acted: number;      // > 0 juste après une action (animation)
}

export interface Fx { type: 'hit' | 'heal' | 'slam' | 'fire' | 'bolt'; x: number; z: number; tx?: number; tz?: number; color?: number; amount?: number }

export const VERSION = 8;

// Ce qui change d'une expédition à l'autre : le donjon et la force des héros.
export interface Run {
  dungeon: number;
  party: HeroKind[];
  stats: Record<Kind, Stats>;
  power: Record<HeroKind, { skill: number; cooldown: number }>;
}

export function baseRun(dungeon = 0, party: HeroKind[] = DEFAULT_PARTY): Run {
  const d = DUNGEONS[dungeon];
  const stats = structuredClone(STATS);
  for (const kind of ['squelette', 'brute', 'dragon', 'liche'] as const) {
    stats[kind].hp = Math.round(stats[kind].hp * d.hp);
    stats[kind].damage = Math.round(stats[kind].damage * d.damage);
  }
  const power = Object.fromEntries(
    (Object.keys(SKILLS) as HeroKind[]).map(k => [k, { skill: POWER[k], cooldown: SKILLS[k].cooldown }]),
  ) as Run['power'];
  return { dungeon, party: [...party], stats, power };
}

// fight : combat ; travel : le groupe marche vers la salle suivante.
export type Phase = 'fight' | 'travel';

// Places à l'entrée d'une salle : le corps à corps devant, les tireurs derrière.
const FRONT = [[-3, 0], [-3.4, -2.2], [-3.4, 2.2], [-2.6, 1.1]];
const BACK = [[-6, 1.4], [-6, -1.4], [-5, 3], [-5, -3]];
function places(s: State): [HeroKind, number, number][] {
  let front = 0, back = 0;
  return s.party.map(kind => {
    const [x, z] = s.stats[kind].range > 1 ? BACK[back++] : FRONT[front++];
    return [kind, x, z];
  });
} // change quand l’état sauvegardé devient incompatible

export interface State extends Run {
  v: number;
  units: Unit[];
  wave: number;
  nextId: number;
  phase: Phase;
  travel: number;     // secondes écoulées dans la phase
  pan: number;        // distance entre la salle quittée et la nouvelle (0 à l'entrée du donjon)
  from: Record<number, { x: number; z: number }>; // positions de départ du trajet
  taunt: number;
  slamTimer: number;
  slam: { x: number; z: number; t: number } | null;
  status: 'playing' | 'won' | 'lost';
  fx: Fx[];           // événements à afficher, vidés par l’affichage
}

function spawn(s: State, kind: Kind, x: number, z: number, hero = false): Unit {
  const u: Unit = { id: s.nextId++, kind, hero, x, z, hp: s.stats[kind].hp, timer: 0.5, skill: 0, order: null, facing: 0, acted: 0 };
  s.units.push(u);
  return u;
}

// Les ennemis sont déjà en place quand le groupe arrive.
function spawnWave(s: State) {
  const wave = DUNGEONS[s.dungeon].waves[s.wave];
  wave.forEach((kind, i) => {
    const z = ((i + 0.5) / wave.length - 0.5) * ARENA.z * 1.7;
    const x = isBoss(kind) ? 5 : 4.5 - (i % 3) * 1.3 + (s.wave % 2) * (i % 2) * 2.2;
    spawn(s, kind, x, z).facing = -Math.PI / 2;
  });
}

const restTime = (s: State) => (s.pan ? TRAVEL.rest : 0);
const walkTime = (s: State) => (s.pan ? TRAVEL.walk : TRAVEL.entrance);

// Avancement du trajet entre 0 et 1, avec départ et arrivée en douceur.
export function progress(s: State): number {
  if (s.phase !== 'travel') return 1;
  const p = Math.max(0, Math.min(1, (s.travel - restTime(s)) / walkTime(s)));
  return p * p * (3 - 2 * p);
}

// Position de la caméra, relative à la salle actuelle.
export const cameraShift = (s: State) => -s.pan * (1 - progress(s));

function place(s: State, p: number) {
  for (const [kind, x, z] of places(s)) {
    const h = s.units.find(u => u.kind === kind)!;
    const a = s.from[h.id];
    h.x = a.x + (x - a.x) * p;
    h.z = a.z + (z - a.z) * p;
    h.facing = p < 1 ? Math.atan2(x - a.x, z - a.z) : Math.PI / 2;
  }
}

// La salle est nettoyée : la suivante est déjà peuplée, le groupe s'y rend.
function advance(s: State) {
  const heroes = s.units.filter(u => u.hero);
  s.wave++;
  s.pan = SPAN;
  s.phase = 'travel';
  s.travel = 0;
  s.taunt = 0;
  s.slam = null;
  s.from = {};
  for (const h of heroes) {
    // En chemin, le groupe reprend son souffle (et se relève).
    h.hp = Math.min(s.stats[h.kind].hp, h.hp + s.stats[h.kind].hp * 0.4);
    h.order = null;
    h.acted = 0;
    h.x -= SPAN; // les coordonnées sont désormais relatives à la nouvelle salle
    s.from[h.id] = { x: h.x, z: h.z };
  }
  s.units = heroes;
  spawnWave(s);
}

export function createState(run: Run = baseRun()): State {
  const s: State = { ...run, v: VERSION, units: [], wave: 0, nextId: 1, phase: 'travel', travel: 0, pan: 0, from: {}, taunt: 0, slamTimer: SLAM.every, slam: null, status: 'playing', fx: [] };
  for (const [kind, x, z] of places(s)) spawn(s, kind, x, z, true);
  spawnWave(s);
  // Le groupe entre dans la première salle par la gauche.
  for (const h of s.units.filter(u => u.hero)) s.from[h.id] = { x: h.x - 10, z: h.z };
  place(s, 0);
  return s;
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
const alive = (u: Unit) => u.hp > 0;

export function order(s: State, heroId: number, o: Order) {
  const hero = s.units.find(u => u.id === heroId && u.hero && alive(u));
  if (!hero || s.phase !== 'fight') return;
  if (o?.type === 'target') {
    const t = s.units.find(u => u.id === o.id && alive(u));
    // Un héros ne peut viser un allié que s'il sait soigner.
    if (!t || (t.hero && !s.stats[hero.kind].heal)) return;
  }
  hero.order = o;
}

export function useSkill(s: State, kind: HeroKind): boolean {
  const hero = s.units.find(u => u.kind === kind && alive(u));
  if (!hero || hero.skill > 0 || s.status !== 'playing' || s.phase !== 'fight') return false;
  const foes = s.units.filter(u => !u.hero && alive(u));
  // Ne pas gaspiller un sort offensif quand il n’y a personne.
  if (kind !== 'gardien' && kind !== 'pretresse' && !foes.length) return false;
  const near = foes.filter(f => dist(hero, f) <= 2.8 + s.stats[f.kind].radius);
  if (kind === 'barbare' && !near.length) return false;
  hero.skill = s.power[kind].cooldown;
  hero.acted = 0.25;
  if (kind === 'gardien') s.taunt = s.power[kind].skill;
  if (kind === 'pretresse') for (const h of s.units.filter(u => u.hero && alive(u))) heal(s, h, s.power[kind].skill);
  if (kind === 'mage') for (const f of foes) { hurt(s, f, s.power[kind].skill); s.fx.push({ type: 'fire', x: f.x, z: f.z }); }
  if (kind === 'rodeuse') {
    const o = hero.order;
    const chosen = o?.type === 'target' ? foes.find(f => f.id === o.id) : undefined;
    const target = chosen ?? foes.reduce((a, b) => (b.hp > a.hp ? b : a));
    s.fx.push({ type: 'bolt', x: hero.x, z: hero.z, tx: target.x, tz: target.z, color: 0xff8a2a });
    hurt(s, target, s.power[kind].skill);
  }
  if (kind === 'barbare') {
    for (const f of near) hurt(s, f, s.power[kind].skill);
    s.fx.push({ type: 'fire', x: hero.x, z: hero.z });
  }
  if (kind === 'voleuse') {
    const o = hero.order;
    const chosen = o?.type === 'target' ? foes.find(f => f.id === o.id) : undefined;
    const target = chosen ?? foes.reduce((a, b) => (b.hp < a.hp ? b : a));
    // Elle surgit au contact de sa proie.
    hero.x = clamp(target.x - s.stats[target.kind].radius - 0.5, ARENA.x);
    hero.z = target.z;
    hero.order = { type: 'target', id: target.id };
    hurt(s, target, s.power[kind].skill);
  }
  return true;
}

function heal(s: State, u: Unit, amount: number) {
  const before = u.hp;
  u.hp = Math.min(s.stats[u.kind].hp, u.hp + amount);
  s.fx.push({ type: 'heal', x: u.x, z: u.z, amount: Math.round(u.hp - before) });
}

function hurt(s: State, u: Unit, amount: number) {
  u.hp = Math.max(0, u.hp - amount);
  s.fx.push({ type: 'hit', x: u.x, z: u.z, amount });
}

function moveTo(s: State, u: Unit, x: number, z: number, dt: number) {
  const d = Math.hypot(x - u.x, z - u.z);
  if (d < 0.001) return;
  const step = Math.min(d, s.stats[u.kind].speed * dt);
  u.facing = Math.atan2(x - u.x, z - u.z);
  u.x += ((x - u.x) / d) * step;
  u.z += ((z - u.z) / d) * step;
}

// S'approche de la cible puis agit dès que la recharge est finie.
function engage(s: State, u: Unit, t: Unit, dt: number) {
  const st = s.stats[u.kind];
  if (dist(u, t) > st.range + st.radius + s.stats[t.kind].radius) return moveTo(s, u, t.x, t.z, dt);
  u.facing = Math.atan2(t.x - u.x, t.z - u.z);
  if (u.timer > 0) return;
  if (u.hero === t.hero) {
    if (t.hp >= s.stats[t.kind].hp) return;
    heal(s, t, st.heal ?? 0);
  } else hurt(s, t, st.damage);
  if (st.bolt !== undefined) s.fx.push({ type: 'bolt', x: u.x, z: u.z, tx: t.x, tz: t.z, color: st.bolt });
  u.timer = st.cooldown;
  u.acted = 0.25;
}

function nearest(u: Unit, list: Unit[]): Unit | undefined {
  return list.reduce<Unit | undefined>((best, o) => (!best || dist(u, o) < dist(u, best) ? o : best), undefined);
}

function heroStep(s: State, u: Unit, dt: number) {
  const o = u.order;
  if (o?.type === 'move') {
    moveTo(s, u, o.x, o.z, dt);
    if (dist(u, o) < 0.05) u.order = null;
    return;
  }
  if (o?.type === 'target') {
    const t = s.units.find(x => x.id === o.id && alive(x));
    if (t) return engage(s, u, t, dt);
    u.order = null;
  }
  // Sans ordre : réflexes, seulement à portée immédiate.
  const st = s.stats[u.kind];
  const reach = (t: Unit) => dist(u, t) <= st.range + st.radius + s.stats[t.kind].radius + (st.heal ? 0 : 1.2);
  if (st.heal) {
    const hurtAllies = s.units.filter(t => t.hero && alive(t) && t.hp < s.stats[t.kind].hp && reach(t));
    hurtAllies.sort((a, b) => a.hp / s.stats[a.kind].hp - b.hp / s.stats[b.kind].hp);
    if (hurtAllies[0]) return engage(s, u, hurtAllies[0], dt);
  }
  const foe = nearest(u, s.units.filter(t => !t.hero && alive(t) && reach(t)));
  if (foe) engage(s, u, foe, dt);
}

function enemyStep(s: State, u: Unit, dt: number) {
  const heroes = s.units.filter(h => h.hero && alive(h));
  const guard = heroes.find(h => h.kind === 'gardien');
  const healer = heroes.find(h => h.kind === 'pretresse');
  // Les squelettes foncent sur la prêtresse : au gardien de la protéger.
  const target = (s.taunt > 0 && guard) || (u.kind === 'squelette' && healer) || nearest(u, heroes);
  if (target) engage(s, u, target, dt);
}

function bossSlam(s: State, dt: number) {
  const boss = s.units.find(u => isBoss(u.kind) && alive(u));
  if (!boss) { s.slam = null; return; }
  if (s.slam) {
    s.slam.t -= dt;
    if (s.slam.t <= 0) {
      for (const h of s.units) if (h.hero && alive(h) && dist(h, s.slam) <= SLAM.radius) hurt(s, h, SLAM.damage);
      s.fx.push({ type: 'slam', x: s.slam.x, z: s.slam.z });
      s.slam = null;
      s.slamTimer = SLAM.every;
    }
    return;
  }
  s.slamTimer -= dt;
  const target = nearest(boss, s.units.filter(h => h.hero && alive(h)));
  if (s.slamTimer <= 0 && target) s.slam = { x: target.x, z: target.z, t: SLAM.warning };
}

// Évite que les unités se superposent.
function separate(units: Unit[]) {
  for (let i = 0; i < units.length; i++) {
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i], b = units[j];
      const min = STATS[a.kind].radius + STATS[b.kind].radius;
      const d = dist(a, b);
      if (d >= min) continue;
      const nx = d > 0.001 ? (b.x - a.x) / d : 1, nz = d > 0.001 ? (b.z - a.z) / d : 0;
      const push = (min - d) / 2;
      a.x -= nx * push; a.z -= nz * push;
      b.x += nx * push; b.z += nz * push;
    }
  }
  for (const u of units) { u.x = clamp(u.x, ARENA.x); u.z = clamp(u.z, ARENA.z); }
}

function travelStep(s: State, dt: number) {
  s.travel += dt;
  place(s, progress(s));
  if (s.travel >= restTime(s) + walkTime(s)) { s.phase = 'fight'; s.travel = 0; }
}

export function step(s: State, dt: number) {
  if (s.status !== 'playing') return;
  if (s.phase !== 'fight') return travelStep(s, dt);
  s.taunt = Math.max(0, s.taunt - dt);
  for (const u of s.units) {
    u.timer = Math.max(0, u.timer - dt);
    u.skill = Math.max(0, u.skill - dt);
    u.acted = Math.max(0, u.acted - dt);
    if (!alive(u)) continue;
    if (u.hero) heroStep(s, u, dt); else enemyStep(s, u, dt);
  }
  bossSlam(s, dt);
  s.units = s.units.filter(u => u.hero || alive(u));
  separate(s.units.filter(alive));

  if (!s.units.some(u => u.hero && alive(u))) { s.status = 'lost'; return; }
  if (s.units.some(u => !u.hero)) return;
  if (s.wave === DUNGEONS[s.dungeon].waves.length - 1) { s.status = 'won'; return; }
  advance(s);
}
