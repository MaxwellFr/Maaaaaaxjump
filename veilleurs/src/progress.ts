// Progression : sauvegarde, niveaux, talents, équipement, forge. Aucun affichage ici.
import { DUNGEONS, ROOM_COUNT } from './config.ts';
import type { HeroKind } from './config.ts';
import { baseRun } from './sim.ts';
import type { Run } from './sim.ts';

export const HEROES: HeroKind[] = ['gardien', 'pretresse', 'mage', 'rodeuse'];

// Multiplicateurs ou ajouts apportés par un talent ou un objet.
export interface Mods {
  hp?: number; damage?: number; heal?: number; cooldown?: number;   // en proportion : 0.2 = +20 %
  range?: number; skill?: number; skillCooldown?: number;
}

export interface Talent { id: string; name: string; text: string; mods: Mods; needs?: string }

export const TALENTS: Record<HeroKind, Talent[]> = {
  gardien: [
    { id: 'rempart', name: 'Rempart', text: '+25 % de vie', mods: { hp: 0.25 } },
    { id: 'riposte', name: 'Riposte', text: '+35 % de dégâts', mods: { damage: 0.35 } },
    { id: 'defi', name: 'Défi', text: 'Provocation dure 3 s de plus', mods: { skill: 3 }, needs: 'rempart' },
  ],
  pretresse: [
    { id: 'grace', name: 'Grâce', text: '+30 % de soins', mods: { heal: 0.3 } },
    { id: 'aube', name: 'Aube', text: 'Lumière soigne 40 de plus', mods: { skill: 40 } },
    { id: 'ferveur', name: 'Ferveur', text: 'Lumière revient 30 % plus vite', mods: { skillCooldown: -0.3 }, needs: 'grace' },
  ],
  mage: [
    { id: 'brasier', name: 'Brasier', text: '+25 % de dégâts', mods: { damage: 0.25 } },
    { id: 'meteores', name: 'Météores', text: 'Pluie de feu : +30 dégâts', mods: { skill: 30 } },
    { id: 'celerite', name: 'Célérité', text: 'Pluie de feu revient 30 % plus vite', mods: { skillCooldown: -0.3 }, needs: 'brasier' },
  ],
  rodeuse: [
    { id: 'oeil', name: 'Œil de faucon', text: '+10 % de dégâts et plus de portée', mods: { damage: 0.1, range: 1 } },
    { id: 'cadence', name: 'Cadence', text: 'Tire 20 % plus vite', mods: { cooldown: -0.2 } },
    { id: 'empennage', name: 'Flèche lourde', text: 'Tir perçant : +60 dégâts', mods: { skill: 60 }, needs: 'oeil' },
  ],
};

export type Slot = 'arme' | 'armure';
export interface Item { id: string; name: string; slot: Slot; text: string; mods: Mods; forge?: number; cost?: number }

export const ITEMS: Item[] = [
  { id: 'arme1', name: 'Arme en fer', slot: 'arme', text: '+12 % dégâts et soins', mods: { damage: 0.12, heal: 0.12 }, forge: 1, cost: 60 },
  { id: 'armure1', name: 'Armure de cuir', slot: 'armure', text: '+15 % de vie', mods: { hp: 0.15 }, forge: 1, cost: 50 },
  { id: 'arme2', name: 'Arme en acier', slot: 'arme', text: '+25 % dégâts et soins', mods: { damage: 0.25, heal: 0.25 }, forge: 2, cost: 160 },
  { id: 'armure2', name: 'Cotte de mailles', slot: 'armure', text: '+30 % de vie', mods: { hp: 0.3 }, forge: 2, cost: 140 },
  { id: 'arme3', name: 'Arme runique', slot: 'arme', text: '+40 % dégâts et soins', mods: { damage: 0.4, heal: 0.4 }, forge: 3, cost: 340 },
  { id: 'armure3', name: 'Harnois de plates', slot: 'armure', text: '+50 % de vie', mods: { hp: 0.5 }, forge: 3, cost: 300 },
  // Trouvés seulement en donjon.
  { id: 'croc', name: 'Croc de Vharn', slot: 'arme', text: '+30 % dégâts et soins, +10 % de vie', mods: { damage: 0.3, heal: 0.3, hp: 0.1 } },
  { id: 'couronne', name: 'Couronne de Morvath', slot: 'armure', text: '+35 % de vie, compétence 20 % plus rapide', mods: { hp: 0.35, skillCooldown: -0.2 } },
];
export const item = (id: string) => ITEMS.find(i => i.id === id)!;

export const HERO_LEVELS = [0, 60, 160, 320, 520];       // expérience requise par niveau
export const PLAYER_LEVELS = [0, 40, 180, 420];
export const FORGE_UPGRADES = [ { level: 2, player: 3, cost: 150 }, { level: 3, player: 4, cost: 350 } ];
export const UNLOCK = { forge: 2 };

export interface Owned { uid: number; id: string; by: HeroKind | null }
export interface Save {
  v: 1;
  gold: number;
  xp: number;                                   // commune au joueur et à ses héros
  talents: Record<HeroKind, string[]>;
  items: Owned[];
  forge: number;
  cleared: number[];                            // donjons terminés au moins une fois
}

export const newSave = (): Save => ({
  v: 1, gold: 0, xp: 0, talents: { gardien: [], pretresse: [], mage: [], rodeuse: [] }, items: [], forge: 1, cleared: [],
});

// Relit une sauvegarde, même ancienne ou incomplète : rien de connu n'est perdu.
export function parseSave(text: string | null): Save {
  const fresh = newSave();
  if (!text) return fresh;
  try {
    const old = JSON.parse(text) as Partial<Save>;
    return {
      ...fresh, ...old, v: 1,
      talents: { ...fresh.talents, ...old.talents },
      items: (old.items ?? []).filter(o => ITEMS.some(i => i.id === o.id)),
    };
  } catch {
    return fresh;
  }
}

const levelFor = (table: number[], xp: number) => table.filter(need => xp >= need).length;
export const heroLevel = (s: Save) => levelFor(HERO_LEVELS, s.xp);
export const playerLevel = (s: Save) => levelFor(PLAYER_LEVELS, s.xp);
export const freePoints = (s: Save, hero: HeroKind) => heroLevel(s) - 1 - s.talents[hero].length;
export const unlocked = (s: Save, dungeon: number) => dungeon === 0 || s.cleared.includes(dungeon - 1);

export function canLearn(s: Save, hero: HeroKind, talent: Talent) {
  return freePoints(s, hero) > 0 && !s.talents[hero].includes(talent.id) && (!talent.needs || s.talents[hero].includes(talent.needs));
}
export function learn(s: Save, hero: HeroKind, id: string) {
  const talent = TALENTS[hero].find(t => t.id === id);
  if (talent && canLearn(s, hero, talent)) s.talents[hero].push(id);
}

const addItem = (s: Save, id: string) => s.items.push({ uid: s.items.reduce((m, i) => Math.max(m, i.uid), 0) + 1, id, by: null });

export function craft(s: Save, id: string): boolean {
  const it = item(id);
  if (!it.cost || !it.forge || it.forge > s.forge || s.gold < it.cost || playerLevel(s) < UNLOCK.forge) return false;
  s.gold -= it.cost;
  addItem(s, id);
  return true;
}

export function upgradeForge(s: Save): boolean {
  const next = FORGE_UPGRADES.find(u => u.level === s.forge + 1);
  if (!next || s.gold < next.cost || playerLevel(s) < next.player) return false;
  s.gold -= next.cost;
  s.forge = next.level;
  return true;
}

// Un héros ne porte qu'un objet par emplacement ; un objet n'a qu'un porteur.
export function equip(s: Save, hero: HeroKind, uid: number) {
  const chosen = s.items.find(i => i.uid === uid);
  if (!chosen) return;
  const slot = item(chosen.id).slot;
  const wasMine = chosen.by === hero;
  for (const o of s.items) if (o.by === hero && item(o.id).slot === slot) o.by = null;
  chosen.by = wasMine ? null : hero;
}

export function modsFor(s: Save, hero: HeroKind): Required<Mods> {
  const total: Required<Mods> = { hp: 0, damage: 0, heal: 0, cooldown: 0, range: 0, skill: 0, skillCooldown: 0 };
  const sources = [
    ...TALENTS[hero].filter(t => s.talents[hero].includes(t.id)).map(t => t.mods),
    ...s.items.filter(o => o.by === hero).map(o => item(o.id).mods),
  ];
  for (const mods of sources) for (const [key, value] of Object.entries(mods)) total[key as keyof Mods] += value;
  return total;
}

// La force des héros pour une expédition : niveau (+8 % par niveau), talents et équipement.
export function runFor(s: Save, dungeon: number): Run {
  const run = baseRun(dungeon);
  const bonus = (heroLevel(s) - 1) * 0.08;
  for (const hero of HEROES) {
    const m = modsFor(s, hero), st = run.stats[hero];
    st.hp = Math.round(st.hp * (1 + bonus + m.hp));
    st.damage = Math.round(st.damage * (1 + bonus + m.damage));
    if (st.heal) st.heal = Math.round(st.heal * (1 + bonus + m.heal));
    st.cooldown = +(st.cooldown * (1 + m.cooldown)).toFixed(3);
    st.range += m.range;
    run.power[hero].skill += m.skill;
    run.power[hero].cooldown = +(run.power[hero].cooldown * (1 + m.skillCooldown)).toFixed(2);
  }
  return run;
}

export interface Reward { gold: number; xp: number; item: string | null; heroLevel: number | null; playerLevel: number | null }

// Appliquée à la fin d'une expédition : les salles nettoyées rapportent, même en cas d'échec.
export function reward(s: Save, dungeon: number, rooms: number, won: boolean): Reward {
  const d = DUNGEONS[dungeon];
  const gold = Math.round((rooms * 15 + (won ? 80 : 0)) * d.reward);
  const xp = Math.round((rooms * 20 + (won ? 60 : 0)) * d.reward);
  const before = { hero: heroLevel(s), player: playerLevel(s) };
  s.gold += gold;
  s.xp += xp;
  let found: string | null = null;
  if (won && rooms >= ROOM_COUNT && !s.cleared.includes(dungeon)) {
    s.cleared.push(dungeon);
    found = d.unique;
    addItem(s, found);
  }
  return {
    gold, xp, item: found,
    heroLevel: heroLevel(s) > before.hero ? heroLevel(s) : null,
    playerLevel: playerLevel(s) > before.player ? playerLevel(s) : null,
  };
}
