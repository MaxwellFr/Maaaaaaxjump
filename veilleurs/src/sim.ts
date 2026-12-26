import { ARENA, POWER, SKILLS, SLAM, STATS, WAVES } from './config.ts';
import type { HeroKind, Kind } from './config.ts';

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

export const VERSION = 3; // change quand l’état sauvegardé devient incompatible

export interface State {
  v: number;
  units: Unit[];
  wave: number;
  nextId: number;
  pause: number;      // répit entre deux vagues
  taunt: number;
  slamTimer: number;
  slam: { x: number; z: number; t: number } | null;
  status: 'playing' | 'won' | 'lost';
  fx: Fx[];           // événements à afficher, vidés par l’affichage
}

function spawn(s: State, kind: Kind, x: number, z: number, hero = false): Unit {
  const u: Unit = { id: s.nextId++, kind, hero, x, z, hp: STATS[kind].hp, timer: 0.5, skill: 0, order: null, facing: 0, acted: 0 };
  s.units.push(u);
  return u;
}

function spawnWave(s: State) {
  const wave = WAVES[s.wave];
  wave.forEach((kind, i) => {
    const z = ((i + 0.5) / wave.length - 0.5) * ARENA.z * 1.7;
    spawn(s, kind, ARENA.x - (i % 2) * 1.2, z).facing = -Math.PI / 2;
  });
}

export function createState(): State {
  const s: State = { v: VERSION, units: [], wave: 0, nextId: 1, pause: 0, taunt: 0, slamTimer: SLAM.every, slam: null, status: 'playing', fx: [] };
  const party: [HeroKind, number, number][] = [['gardien', -3, 0], ['pretresse', -6, 1.4], ['mage', -6, -1.4], ['rodeuse', -5, 3]];
  for (const [kind, x, z] of party) spawn(s, kind, x, z, true).facing = Math.PI / 2;
  spawnWave(s);
  return s;
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));
const alive = (u: Unit) => u.hp > 0;

export function order(s: State, heroId: number, o: Order) {
  const hero = s.units.find(u => u.id === heroId && u.hero && alive(u));
  if (!hero) return;
  if (o?.type === 'target') {
    const t = s.units.find(u => u.id === o.id && alive(u));
    // Un héros ne peut viser un allié que s'il sait soigner.
    if (!t || (t.hero && !STATS[hero.kind].heal)) return;
  }
  hero.order = o;
}

export function useSkill(s: State, kind: HeroKind): boolean {
  const hero = s.units.find(u => u.kind === kind && alive(u));
  if (!hero || hero.skill > 0 || s.status !== 'playing') return false;
  const foes = s.units.filter(u => !u.hero && alive(u));
  // Ne pas gaspiller un sort offensif quand il n’y a personne.
  if ((kind === 'mage' || kind === 'rodeuse') && !foes.length) return false;
  hero.skill = SKILLS[kind].cooldown;
  hero.acted = 0.25;
  if (kind === 'gardien') s.taunt = POWER.tauntSeconds;
  if (kind === 'pretresse') for (const h of s.units.filter(u => u.hero && alive(u))) heal(s, h, POWER.heal);
  if (kind === 'mage') for (const f of foes) { hurt(s, f, POWER.fire); s.fx.push({ type: 'fire', x: f.x, z: f.z }); }
  if (kind === 'rodeuse') {
    const o = hero.order;
    const chosen = o?.type === 'target' ? foes.find(f => f.id === o.id) : undefined;
    const target = chosen ?? foes.reduce((a, b) => (b.hp > a.hp ? b : a));
    s.fx.push({ type: 'bolt', x: hero.x, z: hero.z, tx: target.x, tz: target.z, color: 0xff8a2a });
    hurt(s, target, POWER.pierce);
  }
  return true;
}

function heal(s: State, u: Unit, amount: number) {
  const before = u.hp;
  u.hp = Math.min(STATS[u.kind].hp, u.hp + amount);
  s.fx.push({ type: 'heal', x: u.x, z: u.z, amount: Math.round(u.hp - before) });
}

function hurt(s: State, u: Unit, amount: number) {
  u.hp = Math.max(0, u.hp - amount);
  s.fx.push({ type: 'hit', x: u.x, z: u.z, amount });
}

function moveTo(u: Unit, x: number, z: number, dt: number) {
  const d = Math.hypot(x - u.x, z - u.z);
  if (d < 0.001) return;
  const step = Math.min(d, STATS[u.kind].speed * dt);
  u.facing = Math.atan2(x - u.x, z - u.z);
  u.x += ((x - u.x) / d) * step;
  u.z += ((z - u.z) / d) * step;
}

// S'approche de la cible puis agit dès que la recharge est finie.
function engage(s: State, u: Unit, t: Unit, dt: number) {
  const st = STATS[u.kind];
  if (dist(u, t) > st.range + st.radius + STATS[t.kind].radius) return moveTo(u, t.x, t.z, dt);
  u.facing = Math.atan2(t.x - u.x, t.z - u.z);
  if (u.timer > 0) return;
  if (u.hero === t.hero) {
    if (t.hp >= STATS[t.kind].hp) return;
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
    moveTo(u, o.x, o.z, dt);
    if (dist(u, o) < 0.05) u.order = null;
    return;
  }
  if (o?.type === 'target') {
    const t = s.units.find(x => x.id === o.id && alive(x));
    if (t) return engage(s, u, t, dt);
    u.order = null;
  }
  // Sans ordre : réflexes, seulement à portée immédiate.
  const st = STATS[u.kind];
  const reach = (t: Unit) => dist(u, t) <= st.range + st.radius + STATS[t.kind].radius + (st.heal ? 0 : 1.2);
  if (st.heal) {
    const hurtAllies = s.units.filter(t => t.hero && alive(t) && t.hp < STATS[t.kind].hp && reach(t));
    hurtAllies.sort((a, b) => a.hp / STATS[a.kind].hp - b.hp / STATS[b.kind].hp);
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
  const boss = s.units.find(u => u.kind === 'dragon' && alive(u));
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

export function step(s: State, dt: number) {
  if (s.status !== 'playing') return;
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
  if (s.wave === WAVES.length - 1) { s.status = 'won'; return; }
  if (s.pause === 0) s.pause = 2;
  s.pause = Math.max(0, s.pause - dt);
  if (s.pause === 0) {
    s.wave++;
    // Entre deux vagues, le groupe reprend son souffle (et se relève).
    for (const h of s.units) if (h.hero) h.hp = Math.min(STATS[h.kind].hp, h.hp + STATS[h.kind].hp * 0.4);
    spawnWave(s);
  }
}
