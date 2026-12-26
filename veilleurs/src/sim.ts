import { ACTIVES, ARENA, BOSS_LEVEL, CLASS, effectOf, DEFAULT_PARTY, DUNGEONS, LEVELS, SLAM, SPAN, STATS, TRAVEL, isBoss } from './config.ts';
import type { HeroKind, Kind, Stats } from './config.ts';
import { boonById, offer } from './boons.ts';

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
  stun: number;       // immobilisé
  slow: number;       // ralenti
  meter: number;      // jauge des coups critiques
  saved: boolean; raised: boolean;     // « second souffle » déjà utilisé dans cette salle
}

export interface Fx { type: 'hit' | 'heal' | 'slam' | 'fire' | 'bolt' | 'burst' | 'ult'; x: number; z: number; tx?: number; tz?: number; color?: number; amount?: number }

export const VERSION = 13;
// Jauge de l'ultime : elle monte avec le temps de combat et les ennemis vaincus.
export const CHARGE = { perSecond: 1.8, perKill: 4, full: 100 };

// Effets passifs d'un héros, apportés par ses talents, passives et objets.
export interface Perks {
  armor: number; thorns: number; regen: number; lifesteal: number; crit: number; splash: number;
  execute: number; echo: number; slow: number; second: number; haste: number;
  // Passifs des objets légendaires.
  chain: number; aura: number; surge: number; revive: number; enrage: number;
}
export const noPerks = (): Perks => ({ armor: 0, thorns: 0, regen: 0, lifesteal: 0, crit: 0, splash: 0, execute: 0, echo: 0, slow: 0, second: 0, haste: 0, chain: 0, aura: 0, surge: 0, revive: 0, enrage: 0 });

// Ce qui change d'une expédition à l'autre : le donjon et la force des héros.
export interface Run {
  dungeon: number;
  level: number;
  waves: Kind[][];
  rooms: string[];
  rogue: boolean;     // propose des bonus entre les salles
  ultimate: { id: string; power: number } | null;   // celui du héros qui commande
  party: HeroKind[];
  stats: Record<Kind, Stats>;
  power: Record<HeroKind, { skill: number; cooldown: number }>;
  actives: Record<HeroKind, string>;
  perks: Record<HeroKind, Perks>;
}

export function baseRun(dungeon = 0, party: HeroKind[] = DEFAULT_PARTY, level = BOSS_LEVEL): Run {
  const d = DUNGEONS[dungeon], { scale, waves } = LEVELS[level];
  const stats = structuredClone(STATS);
  for (const kind of ['squelette', 'brute', 'dragon', 'liche'] as const) {
    stats[kind].hp = Math.round(stats[kind].hp * d.hp * scale * d.tune[level]);
    stats[kind].damage = Math.round(stats[kind].damage * d.damage * scale * d.tune[level]);
  }
  const kinds = Object.keys(ACTIVES) as HeroKind[];
  const each = <T>(make: (k: HeroKind) => T) => Object.fromEntries(kinds.map(k => [k, make(k)])) as Record<HeroKind, T>;
  return {
    dungeon, level, rogue: false, ultimate: null, party: [...party], stats,
    waves: waves.map(i => d.waves[i]),
    rooms: waves.map((i, n) => d.rooms[level === BOSS_LEVEL ? i : n]),
    power: each(k => ({ skill: ACTIVES[k][0].power, cooldown: ACTIVES[k][0].cooldown })),
    actives: each(k => ACTIVES[k][0].id),
    perks: each(noPerks),
  };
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
}

export interface State extends Run {
  v: number;
  seed: number;
  offer: string[];    // bonus proposés : le voyage attend un choix
  boons: string[];
  time: number;       // secondes de combat
  downs: number;      // héros tombés
  units: Unit[];
  wave: number;
  nextId: number;
  phase: Phase;
  travel: number;     // secondes écoulées dans la phase
  pan: number;        // distance entre la salle quittée et la nouvelle (0 à l'entrée du donjon)
  from: Record<number, { x: number; z: number }>; // positions de départ du trajet
  taunt: number;
  shield: number;     // groupe protégé
  rally: number;      // groupe enragé
  charge: number;     // jauge de l'ultime
  bloom: number;      // groupe en train de régénérer
  slamTimer: number;
  slam: { x: number; z: number; t: number } | null;
  status: 'playing' | 'won' | 'lost';
  fx: Fx[];           // événements à afficher, vidés par l’affichage
}

function spawn(s: State, kind: Kind, x: number, z: number, hero = false): Unit {
  const u: Unit = { id: s.nextId++, kind, hero, x, z, hp: s.stats[kind].hp, timer: 0.5, skill: 0, order: null, facing: 0, acted: 0, stun: 0, slow: 0, meter: 0, saved: false, raised: false };
  s.units.push(u);
  return u;
}

// Les ennemis sont déjà en place quand le groupe arrive.
function spawnWave(s: State) {
  const wave = s.waves[s.wave];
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
  s.shield = 0;
  s.rally = 0;
  s.bloom = 0;
  s.slam = null;
  s.from = {};
  for (const h of heroes) {
    // En chemin, le groupe reprend son souffle (et se relève).
    h.hp = Math.min(s.stats[h.kind].hp, h.hp + s.stats[h.kind].hp * 0.4);
    h.order = null;
    h.acted = 0;
    h.saved = h.raised = false;
    h.x -= SPAN; // les coordonnées sont désormais relatives à la nouvelle salle
    s.from[h.id] = { x: h.x, z: h.z };
  }
  s.units = heroes;
  spawnWave(s);
  if (s.rogue) { const o = offer(s.seed); s.offer = o.ids; s.seed = o.seed; }
}

export function createState(run: Run = baseRun(), seed = 1): State {
  const s: State = { ...run, seed, offer: [], boons: [], time: 0, downs: 0, v: VERSION, units: [], wave: 0, nextId: 1, phase: 'travel', travel: 0, pan: 0, from: {}, taunt: 0, shield: 0, rally: 0, bloom: 0, charge: 0, slamTimer: SLAM.every, slam: null, status: 'playing', fx: [] };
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

export function chooseBoon(s: State, id: string) {
  if (!s.offer.includes(id)) return;
  s.offer = [];
  s.boons.push(id);
  boonById(id).apply(s);
}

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
  const id = effectOf(kind, s.actives[kind]), power = s.power[kind].skill;
  const foes = s.units.filter(u => !u.hero && alive(u));
  const party = s.units.filter(u => u.hero);
  const near = foes.filter(f => dist(hero, f) <= 2.8 + s.stats[f.kind].radius);
  // Ne pas gaspiller un sort quand il n’a aucun effet.
  if (!['provocation', 'bouclier', 'lumiere', 'renaissance', 'germes'].includes(id) && !foes.length) return false;
  if (['tourbillon', 'seisme', 'jugement'].includes(id) && !near.length) return false;
  const o = hero.order;
  const chosen = o?.type === 'target' ? foes.find(f => f.id === o.id) : undefined;
  hero.skill = s.power[kind].cooldown;
  hero.acted = 0.25;

  const glow = (u: Unit, color: number) => s.fx.push({ type: 'burst', x: u.x, z: u.z, color });
  if (id === 'provocation') s.taunt = power;
  if (id === 'bouclier') { s.shield = power; party.filter(alive).forEach(h => glow(h, 0x7ab8ff)); }
  if (id === 'lumiere') for (const h of party.filter(alive)) heal(s, h, power);
  if (id === 'renaissance') {
    const fallen = party.find(h => !alive(h));
    if (fallen) { fallen.order = null; heal(s, fallen, Math.round(power)); }
    else {
      const ratio = (u: Unit) => u.hp / s.stats[u.kind].hp;
      heal(s, party.reduce((a, b) => (ratio(b) < ratio(a) ? b : a)), power);
    }
  }
  if (id === 'pluie') for (const f of foes) { hurt(s, f, power, hero); s.fx.push({ type: 'fire', x: f.x, z: f.z }); }
  if (id === 'nova') for (const f of foes) { hurt(s, f, power, hero); stun(f, 2.8); glow(f, 0x8fe3ff); }
  if (id === 'percant' || id === 'paralysie') {
    const target = chosen ?? foes.reduce((a, b) => (b.hp > a.hp ? b : a));
    s.fx.push({ type: 'bolt', x: hero.x, z: hero.z, tx: target.x, tz: target.z, color: id === 'percant' ? 0xff8a2a : 0xb98cff });
    hurt(s, target, power, hero);
    if (id === 'paralysie') { stun(target, 5); glow(target, 0xb98cff); }
  }
  if (id === 'tourbillon') {
    for (const f of near) hurt(s, f, power, hero);
    s.fx.push({ type: 'fire', x: hero.x, z: hero.z });
  }
  if (id === 'jugement') {
    for (const f of near) { hurt(s, f, power, hero); glow(f, 0xffe08a); }
    for (const h of party.filter(alive)) heal(s, h, power * 0.4);
  }
  if (id === 'germes') { s.bloom = power; party.filter(alive).forEach(h => glow(h, 0x7dff6a)); }
  if (id === 'drain') {
    for (const f of foes) { hurt(s, f, power, hero); glow(f, 0x6affd0); }
    for (const h of party.filter(alive)) heal(s, h, power * 0.6);
  }
  if (id === 'seisme') {
    for (const f of near) { hurt(s, f, power, hero); stun(f, 3); }
    s.fx.push({ type: 'slam', x: hero.x, z: hero.z });
  }
  if (id === 'cri') { s.rally = power; party.filter(alive).forEach(h => glow(h, 0xff7a3d)); }
  if (id === 'ombre') {
    const target = chosen ?? foes.reduce((a, b) => (b.hp < a.hp ? b : a));
    // Elle surgit au contact de sa proie.
    hero.x = clamp(target.x - s.stats[target.kind].radius - 0.5, ARENA.x);
    hero.z = target.z;
    hero.order = { type: 'target', id: target.id };
    hurt(s, target, power, hero);
  }
  if (id === 'lames') {
    for (const f of [...foes].sort((a, b) => a.hp - b.hp).slice(0, 3)) { hurt(s, f, power, hero); glow(f, 0xd9a0ff); }
  }
  const surge = perks(s, hero)?.surge;
  if (surge) for (const h of party.filter(alive)) heal(s, h, s.stats[h.kind].hp * surge);
  return true;
}

// L'ultime du héros : il ne dépend d'aucun combattant.
export function useUltimate(s: State): boolean {
  const ult = s.ultimate;
  if (!ult || s.charge < CHARGE.full || s.status !== 'playing' || s.phase !== 'fight' || s.offer.length) return false;
  const party = s.units.filter(u => u.hero && alive(u)), foes = s.units.filter(u => !u.hero && alive(u));
  if (!foes.length) return false;
  s.charge = 0;
  const k = ult.power;
  const glow = (u: Unit, color: number) => s.fx.push({ type: 'burst', x: u.x, z: u.z, color });
  s.fx.push({ type: 'ult', x: 0, z: 0 });
  if (ult.id === 'jugement_royal') {
    for (const h of party) heal(s, h, s.stats[h.kind].hp * 0.5 * k);
    s.shield = 5;
  }
  if (ult.id === 'waaagh') { s.rally = 8 * k; for (const h of party) { h.timer = 0; glow(h, 0x8dff4a); } }
  if (ult.id === 'mirage') for (const h of party) { h.skill = 0; h.timer = 0; glow(h, 0xffa04a); }
  if (ult.id === 'foret') {
    for (const f of foes) { stun(f, 4 * k); glow(f, 0x4affb0); }
    s.bloom = 6 * k;
  }
  if (ult.id === 'rugissement') {
    for (const f of foes) { hurt(s, f, 70 * k); stun(f, 2); glow(f, 0xffc070); }
    s.shield = 5;
  }
  return true;
}

// Les boss résistent à l'immobilisation.
function stun(u: Unit, seconds: number) {
  u.stun = Math.max(u.stun, isBoss(u.kind) ? seconds / 2 : seconds);
}

function heal(s: State, u: Unit, amount: number) {
  const before = u.hp;
  u.hp = Math.min(s.stats[u.kind].hp, u.hp + Math.round(amount));
  s.fx.push({ type: 'heal', x: u.x, z: u.z, amount: Math.round(u.hp - before) });
}

const perks = (s: State, u: Unit) => (u.hero ? s.perks[u.kind as HeroKind] : undefined);

function hurt(s: State, u: Unit, amount: number, source?: Unit) {
  const p = perks(s, u);
  const taken = Math.round(amount * (1 - (p?.armor ?? 0)) * (u.hero && s.shield > 0 ? 0.5 : 1));
  const wasAlive = alive(u);
  u.hp = Math.max(0, u.hp - taken);
  s.fx.push({ type: 'hit', x: u.x, z: u.z, amount: taken });
  if (wasAlive && !alive(u)) {
    if (p?.second && !u.saved) {
      u.saved = true;
      u.hp = Math.round(s.stats[u.kind].hp * p.second);
    } else if (u.hero) {
      // Un allié peut relever le premier héros tombé de la salle.
      const savior = s.units.find(h => h.hero && h !== u && alive(h) && !h.raised && perks(s, h)!.revive);
      if (savior) {
        savior.raised = true;
        u.hp = Math.round(s.stats[u.kind].hp * perks(s, savior)!.revive);
        s.fx.push({ type: 'burst', x: u.x, z: u.z, color: 0xffe08a });
      } else s.downs++;
    }
    if (!u.hero) s.charge = Math.min(CHARGE.full, s.charge + CHARGE.perKill);
    if (!u.hero && source) source.skill = Math.max(0, source.skill - (perks(s, source)?.haste ?? 0));
  }
  if (p?.thorns && source && !source.hero) hurt(s, source, taken * p.thorns, u);
}

// Attaque de base, avec les effets passifs de son auteur.
function strike(s: State, u: Unit, t: Unit) {
  const p = perks(s, u);
  let amount = s.stats[u.kind].damage * (u.hero && s.rally > 0 ? 1.4 : 1);
  if (p) {
    const aura = s.units.reduce((sum, h) => sum + (h.hero && alive(h) ? s.perks[h.kind as HeroKind].aura : 0), 0);
    amount *= (1 + aura) * (1 + p.enrage * (1 - u.hp / s.stats[u.kind].hp));
    if (t.hp < s.stats[t.kind].hp * 0.35) amount *= 1 + p.execute;
    u.meter += p.crit;
    if (u.meter >= 1) { u.meter -= 1; amount *= 2; }
  }
  hurt(s, t, amount, u);
  if (!p) return;
  if (p.lifesteal && u.hp < s.stats[u.kind].hp) heal(s, u, amount * p.lifesteal);
  if (p.splash) {
    for (const o of s.units) if (o !== t && !o.hero && alive(o) && dist(o, t) <= 2) hurt(s, o, amount * p.splash, u);
  }
  if (p.slow) t.slow = p.slow;
  if (p.chain) {
    const next = nearest(t, s.units.filter(o => o !== t && !o.hero && alive(o)));
    if (next) {
      s.fx.push({ type: 'bolt', x: t.x, z: t.z, tx: next.x, tz: next.z, color: 0xffd23f });
      hurt(s, next, amount * p.chain, u);
    }
  }
}

function moveTo(s: State, u: Unit, x: number, z: number, dt: number) {
  const d = Math.hypot(x - u.x, z - u.z);
  if (d < 0.001) return;
  const step = Math.min(d, s.stats[u.kind].speed * (u.slow > 0 ? 0.6 : 1) * dt);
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
    const echo = perks(s, u)?.echo;
    if (echo) {
      const ratio = (a: Unit) => a.hp / s.stats[a.kind].hp;
      const other = s.units.filter(a => a.hero && a !== t && alive(a) && ratio(a) < 1).sort((a, b) => ratio(a) - ratio(b))[0];
      if (other) heal(s, other, (st.heal ?? 0) * echo);
    }
  } else strike(s, u, t);
  if (st.bolt !== undefined) s.fx.push({ type: 'bolt', x: u.x, z: u.z, tx: t.x, tz: t.z, color: st.bolt });
  u.timer = st.cooldown * (u.slow > 0 ? 1.4 : 1);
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
  const guard = heroes.find(h => CLASS[h.kind as HeroKind] === 'gardien');
  const healer = heroes.find(h => CLASS[h.kind as HeroKind] === 'pretresse');
  // Les squelettes foncent sur la prêtresse : au gardien de la protéger.
  const target = (s.taunt > 0 && guard) || (u.kind === 'squelette' && healer) || nearest(u, heroes);
  if (target) engage(s, u, target, dt);
}

function bossSlam(s: State, dt: number) {
  const boss = s.units.find(u => isBoss(u.kind) && alive(u));
  if (!boss) { s.slam = null; return; }
  if (boss.stun > 0) return;
  if (s.slam) {
    s.slam.t -= dt;
    if (s.slam.t <= 0) {
      for (const h of s.units) if (h.hero && alive(h) && dist(h, s.slam) <= SLAM.radius) hurt(s, h, s.stats[boss.kind].damage * 1.2, boss);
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
  if (s.status !== 'playing' || s.offer.length) return;
  if (s.phase !== 'fight') return travelStep(s, dt);
  s.time += dt;
  s.charge = Math.min(CHARGE.full, s.charge + CHARGE.perSecond * dt);
  s.taunt = Math.max(0, s.taunt - dt);
  s.shield = Math.max(0, s.shield - dt);
  s.rally = Math.max(0, s.rally - dt);
  s.bloom = Math.max(0, s.bloom - dt);
  for (const u of s.units) {
    u.timer = Math.max(0, u.timer - dt);
    u.skill = Math.max(0, u.skill - dt);
    u.acted = Math.max(0, u.acted - dt);
    u.slow = Math.max(0, u.slow - dt);
    if (!alive(u)) continue;
    if (u.hero && s.bloom > 0) u.hp = Math.min(s.stats[u.kind].hp, u.hp + s.stats[u.kind].hp * 0.045 * dt);
    const regen = perks(s, u)?.regen;
    if (regen) u.hp = Math.min(s.stats[u.kind].hp, u.hp + s.stats[u.kind].hp * regen * dt);
    if (u.stun > 0) { u.stun = Math.max(0, u.stun - dt); continue; }
    if (u.hero) heroStep(s, u, dt); else enemyStep(s, u, dt);
  }
  bossSlam(s, dt);
  s.units = s.units.filter(u => u.hero || alive(u));
  separate(s.units.filter(alive));

  if (!s.units.some(u => u.hero && alive(u))) { s.status = 'lost'; return; }
  if (s.units.some(u => !u.hero)) return;
  if (s.wave === s.waves.length - 1) { s.status = 'won'; return; }
  advance(s);
}
