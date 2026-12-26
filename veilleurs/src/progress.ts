// Progression : sauvegarde, niveaux, talents, équipement, forge. Aucun affichage ici.
import { DEFAULT_PARTY, DUNGEONS, PARTY_SIZE, ROOM_COUNT } from './config.ts';
import type { HeroKind } from './config.ts';
import { baseRun } from './sim.ts';
import type { Run } from './sim.ts';

export const HEROES: HeroKind[] = [...DEFAULT_PARTY, 'barbare', 'voleuse'];

// Recrues de la taverne.
export const RECRUITS: Partial<Record<HeroKind, { gold: number; level: number }>> = {
  barbare: { gold: 200, level: 2 },
  voleuse: { gold: 350, level: 3 },
};
export const ROLES: Record<HeroKind, string> = {
  gardien: 'Encaisse les coups et protège le groupe.',
  pretresse: 'Soigne les alliés vers qui tu la glisses.',
  mage: 'Fragile, mais frappe tous les ennemis.',
  rodeuse: 'Tire de très loin sur les cibles solides.',
  barbare: 'Frappe lourdement tout ce qui l’entoure.',
  voleuse: 'Bondit sur une proie et l’achève.',
};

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
  barbare: [
    { id: 'cuir', name: 'Cuir épais', text: '+25 % de vie', mods: { hp: 0.25 } },
    { id: 'rage', name: 'Rage', text: '+25 % de dégâts', mods: { damage: 0.25 } },
    { id: 'tempete', name: 'Tempête', text: 'Tourbillon : +50 dégâts', mods: { skill: 50 }, needs: 'rage' },
  ],
  voleuse: [
    { id: 'vivacite', name: 'Vivacité', text: 'Frappe 20 % plus vite', mods: { cooldown: -0.2 } },
    { id: 'poison', name: 'Poison', text: '+30 % de dégâts', mods: { damage: 0.3 } },
    { id: 'traque', name: 'Traque', text: 'Frappe de l’ombre : +80 dégâts', mods: { skill: 80 }, needs: 'poison' },
  ],
};

export type Slot = 'arme' | 'armure';
export type Family = 'epee' | 'baton' | 'arbalete';
export interface Item { id: string; name: string; slot: Slot; text: string; mods: Mods; family?: Family; forge?: number; cost?: number }

// Chaque classe a son type d'arme ; les armures vont à tout le monde.
export const FAMILIES: Record<Family, { label: string; users: HeroKind[] }> = {
  epee:     { label: 'Épées', users: ['gardien', 'barbare', 'voleuse'] },
  baton:    { label: 'Bâtons', users: ['pretresse', 'mage'] },
  arbalete: { label: 'Arbalètes', users: ['rodeuse'] },
};
export const familyOf = (hero: HeroKind) => (Object.keys(FAMILIES) as Family[]).find(f => FAMILIES[f].users.includes(hero))!;

const TIERS = [
  { bonus: 0.12, forge: 1, cost: 60, names: ['Épée en fer', 'Bâton de chêne', 'Arbalète de chasse'] },
  { bonus: 0.25, forge: 2, cost: 160, names: ['Épée en acier', 'Bâton de cristal', 'Arbalète renforcée'] },
  { bonus: 0.4, forge: 3, cost: 340, names: ['Épée runique', 'Bâton runique', 'Arbalète runique'] },
];
const WEAPONS: Item[] = TIERS.flatMap((t, i) => (Object.keys(FAMILIES) as Family[]).map((family, f): Item => ({
  id: `${family}${i + 1}`, name: t.names[f], slot: 'arme', family,
  text: `+${Math.round(t.bonus * 100)} % ${family === 'baton' ? 'dégâts et soins' : 'dégâts'}`,
  mods: { damage: t.bonus, heal: t.bonus }, forge: t.forge, cost: t.cost,
})));

export const ITEMS: Item[] = [
  ...WEAPONS,
  { id: 'armure1', name: 'Armure de cuir', slot: 'armure', text: '+15 % de vie', mods: { hp: 0.15 }, forge: 1, cost: 50 },
  { id: 'armure2', name: 'Cotte de mailles', slot: 'armure', text: '+30 % de vie', mods: { hp: 0.3 }, forge: 2, cost: 140 },
  { id: 'armure3', name: 'Harnois de plates', slot: 'armure', text: '+50 % de vie', mods: { hp: 0.5 }, forge: 3, cost: 300 },
  // Trouvés seulement en donjon.
  { id: 'croc', name: 'Croc de Vharn', slot: 'arme', family: 'epee', text: '+30 % dégâts, +10 % de vie', mods: { damage: 0.3, hp: 0.1 } },
  { id: 'couronne', name: 'Couronne de Morvath', slot: 'armure', text: '+35 % de vie, compétence 20 % plus rapide', mods: { hp: 0.35, skillCooldown: -0.2 } },
];
export const item = (id: string) => ITEMS.find(i => i.id === id)!;
export const canWear = (hero: HeroKind, id: string) => {
  const family = item(id).family;
  return !family || FAMILIES[family].users.includes(hero);
};

// Les anciennes armes « génériques » prennent le type de leur porteur.
function upgradeItem(o: Owned): Owned {
  const old = /^arme(\d)$/.exec(o.id);
  const next = old ? { ...o, id: `${familyOf(o.by ?? 'gardien')}${old[1]}` } : o;
  if (!ITEMS.some(i => i.id === next.id)) return next;
  return next.by && !canWear(next.by, next.id) ? { ...next, by: null } : next;
}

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
  recruited: HeroKind[];
  party: HeroKind[];                            // ceux qui partent en expédition
}

export const newSave = (): Save => ({
  v: 1, gold: 0, xp: 0, talents: { gardien: [], pretresse: [], mage: [], rodeuse: [], barbare: [], voleuse: [] }, items: [], forge: 1, cleared: [],
  recruited: [...DEFAULT_PARTY], party: [...DEFAULT_PARTY],
});

// Relit une sauvegarde, même ancienne ou incomplète : rien de connu n'est perdu.
export function parseSave(text: string | null): Save {
  const fresh = newSave();
  if (!text) return fresh;
  try {
    const old = JSON.parse(text) as Partial<Save>;
    const recruited = [...new Set([...DEFAULT_PARTY, ...(old.recruited ?? [])])].filter(h => HEROES.includes(h));
    const party = (old.party ?? []).filter(h => recruited.includes(h)).slice(0, PARTY_SIZE);
    return {
      ...fresh, ...old, v: 1, recruited, party: party.length ? party : fresh.party,
      talents: { ...fresh.talents, ...old.talents },
      items: (old.items ?? []).map(upgradeItem).filter(o => ITEMS.some(i => i.id === o.id)),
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
  if (!chosen || !canWear(hero, chosen.id)) return;
  const slot = item(chosen.id).slot;
  const wasMine = chosen.by === hero;
  for (const o of s.items) if (o.by === hero && item(o.id).slot === slot) o.by = null;
  chosen.by = wasMine ? null : hero;
}

export function canRecruit(s: Save, hero: HeroKind) {
  const r = RECRUITS[hero];
  return !!r && !s.recruited.includes(hero) && s.gold >= r.gold && playerLevel(s) >= r.level;
}
export function recruit(s: Save, hero: HeroKind): boolean {
  if (!canRecruit(s, hero)) return false;
  s.gold -= RECRUITS[hero]!.gold;
  s.recruited.push(hero);
  return true;
}
// Ajoute ou retire un héros du groupe (entre 1 et 4 membres).
export function toggleParty(s: Save, hero: HeroKind) {
  if (s.party.includes(hero)) {
    if (s.party.length > 1) s.party = s.party.filter(h => h !== hero);
  } else if (s.recruited.includes(hero) && s.party.length < PARTY_SIZE) s.party.push(hero);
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
  const run = baseRun(dungeon, s.party);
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
