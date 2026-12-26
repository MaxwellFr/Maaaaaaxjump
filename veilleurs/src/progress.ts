// Progression : sauvegarde, niveaux, talents, équipement, forge. Aucun affichage ici.
import { ACTIVES, ALT_LEVEL, DEFAULT_PARTY, DUNGEONS, PARTY_SIZE, ROOM_COUNT } from './config.ts';
import type { HeroKind } from './config.ts';
import { baseRun, noPerks } from './sim.ts';
import type { Perks, Run } from './sim.ts';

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

// Ajouts apportés par un talent, une passive ou un objet (proportions : 0.2 = +20 %).
export interface Mods extends Partial<Perks> {
  hp?: number; damage?: number; heal?: number; cooldown?: number; range?: number;
  power?: number; skillCooldown?: number;                        // compétence principale
}
export interface Talent { id: string; name: string; text: string; mods: Mods }
export interface Branch { name: string; nodes: [Talent, Talent, Talent] }

const t = (id: string, name: string, text: string, mods: Mods): Talent => ({ id, name, text, mods });

// Arbre de talents : trois voies par héros, à monter de haut en bas.
export const TREES: Record<HeroKind, Branch[]> = {
  gardien: [
    { name: 'Rempart', nodes: [t('rempart', 'Carrure', '+20 % de vie', { hp: 0.2 }), t('acier', 'Peau d’acier', '-15 % de dégâts subis', { armor: 0.15 }), t('indomptable', 'Indomptable', 'Survit une fois par salle', { second: 0.35 })] },
    { name: 'Vengeance', nodes: [t('riposte', 'Riposte', '+30 % de dégâts', { damage: 0.3 }), t('epines', 'Épines', 'Renvoie 25 % des coups', { thorns: 0.25 }), t('balayage', 'Balayage', 'Ses coups touchent les voisins', { splash: 0.5 })] },
    { name: 'Commandement', nodes: [t('defi', 'Voix forte', 'Compétence +30 %', { power: 0.3 }), t('zele', 'Zèle', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('legende', 'Légende', '+15 % vie et compétence +30 %', { hp: 0.15, power: 0.3 })] },
  ],
  pretresse: [
    { name: 'Guérison', nodes: [t('grace', 'Grâce', '+25 % de soins', { heal: 0.25 }), t('echo', 'Écho', 'Soigne aussi un 2e allié', { echo: 0.5 }), t('sainte', 'Sainteté', '+35 % de soins', { heal: 0.35 })] },
    { name: 'Foi', nodes: [t('aube', 'Aube', 'Compétence +30 %', { power: 0.3 }), t('ferveur', 'Ferveur', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('miracle', 'Miracle', 'Compétence +50 %', { power: 0.5 })] },
    { name: 'Ascèse', nodes: [t('robe', 'Robe bénie', '+25 % de vie', { hp: 0.25 }), t('priere', 'Prière', 'Régénère sa vie', { regen: 0.02 }), t('martyre', 'Martyre', 'Survit une fois par salle', { second: 0.5 })] },
  ],
  mage: [
    { name: 'Feu', nodes: [t('brasier', 'Brasier', '+25 % de dégâts', { damage: 0.25 }), t('embrasement', 'Embrasement', 'Ses tirs explosent', { splash: 0.45 }), t('fournaise', 'Fournaise', '+35 % de dégâts', { damage: 0.35 })] },
    { name: 'Givre', nodes: [t('froid', 'Froid', 'Ses tirs ralentissent', { slow: 2 }), t('cristal', 'Cristal', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('hiver', 'Hiver', 'Exécute les blessés', { execute: 0.6 })] },
    { name: 'Arcanes', nodes: [t('meteores', 'Puissance', 'Compétence +30 %', { power: 0.3 }), t('celerite', 'Célérité', 'Compétence 25 % plus vite', { skillCooldown: -0.25 }), t('archimage', 'Archimage', 'Compétence +50 %', { power: 0.5 })] },
  ],
  rodeuse: [
    { name: 'Précision', nodes: [t('oeil', 'Œil de faucon', '+15 % dégâts et portée', { damage: 0.15, range: 1 }), t('faille', 'Point faible', 'Coups doubles (1 sur 4)', { crit: 0.25 }), t('empennage', 'Coup de grâce', 'Exécute les blessés', { execute: 0.8 })] },
    { name: 'Rafale', nodes: [t('cadence', 'Cadence', 'Tire 15 % plus vite', { cooldown: -0.15 }), t('ricochet', 'Ricochet', 'Les carreaux rebondissent', { splash: 0.4 }), t('deluge', 'Déluge', 'Tire 20 % plus vite', { cooldown: -0.2 })] },
    { name: 'Survie', nodes: [t('cape', 'Cape', '+25 % de vie', { hp: 0.25 }), t('piege', 'Entrave', 'Ses tirs ralentissent', { slow: 2 }), t('traqueuse', 'Traqueuse', 'Chaque mort recharge (3 s)', { haste: 3 })] },
  ],
  barbare: [
    { name: 'Fureur', nodes: [t('rage', 'Rage', '+25 % de dégâts', { damage: 0.25 }), t('fendoir', 'Fendoir', 'Ses coups fauchent', { splash: 0.5 }), t('carnage', 'Carnage', 'Exécute les blessés', { execute: 0.7 })] },
    { name: 'Sang', nodes: [t('cuir', 'Cuir épais', '+25 % de vie', { hp: 0.25 }), t('sangsue', 'Soif de sang', 'Vole 20 % de la vie', { lifesteal: 0.2 }), t('increvable', 'Increvable', 'Survit une fois par salle', { second: 0.4 })] },
    { name: 'Tempête', nodes: [t('souffle', 'Souffle', 'Compétence +30 %', { power: 0.3 }), t('elan', 'Élan', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('tempete', 'Ouragan', 'Compétence +50 %', { power: 0.5 })] },
  ],
  voleuse: [
    { name: 'Lames', nodes: [t('poison', 'Poison', '+25 % de dégâts', { damage: 0.25 }), t('entaille', 'Entaille', 'Coups doubles (1 sur 4)', { crit: 0.25 }), t('assassin', 'Assassinat', 'Exécute les blessés', { execute: 0.9 })] },
    { name: 'Agilité', nodes: [t('vivacite', 'Vivacité', 'Frappe 15 % plus vite', { cooldown: -0.15 }), t('esquive', 'Esquive', '-20 % de dégâts subis', { armor: 0.2 }), t('spectre', 'Spectre', 'Survit une fois par salle', { second: 0.4 })] },
    { name: 'Ombre', nodes: [t('traque', 'Traque', 'Compétence +35 %', { power: 0.35 }), t('voile', 'Voile', 'Chaque mort recharge (3 s)', { haste: 3 })
      , t('nuit', 'Nuit noire', 'Compétence +50 %', { power: 0.5 })] },
  ],
};

// Passives : une à équiper dès le niveau 2, une seconde au niveau 5.
export const PASSIVE_LEVELS = [2, 5];
export const PASSIVES: Record<HeroKind, Talent[]> = {
  gardien: [t('garde', 'Garde haute', '-12 % de dégâts subis', { armor: 0.12 }), t('pointes', 'Armure à pointes', 'Renvoie 20 % des coups', { thorns: 0.2 }), t('vigueur', 'Vigueur', 'Régénère sa vie', { regen: 0.015 })],
  pretresse: [t('halo', 'Halo', 'Régénère sa vie', { regen: 0.02 }), t('partage', 'Partage', 'Soigne aussi un 2e allié', { echo: 0.3 }), t('sagesse', 'Sagesse', 'Compétence 15 % plus vite', { skillCooldown: -0.15 })],
  mage: [t('etincelle', 'Étincelle', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('givre', 'Givre', 'Ses tirs ralentissent', { slow: 1.5 }), t('barriere', 'Barrière', '-20 % de dégâts subis', { armor: 0.2 })],
  rodeuse: [t('chasse', 'Instinct', 'Exécute les blessés', { execute: 0.4 }), t('leste', 'Pas léger', '-15 % de dégâts subis', { armor: 0.15 }), t('adresse', 'Adresse', 'Coups doubles (1 sur 6)', { crit: 0.17 })],
  barbare: [t('vampire', 'Morsure', 'Vole 12 % de la vie', { lifesteal: 0.12 }), t('cuirasse', 'Cicatrices', '-15 % de dégâts subis', { armor: 0.15 }), t('brute', 'Brutalité', '+15 % de dégâts', { damage: 0.15 })],
  voleuse: [t('sournois', 'Coup sournois', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('rapine', 'Rapine', 'Vole 15 % de la vie', { lifesteal: 0.15 }), t('relance', 'Relance', 'Chaque mort recharge (2 s)', { haste: 2 })],
};

export type Slot = 'arme' | 'armure' | 'bijou';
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
  { id: 'bague', name: 'Bague de vigueur', slot: 'bijou', text: '+10 % de dégâts, soins et vie', mods: { damage: 0.1, heal: 0.1, hp: 0.1 }, forge: 1, cost: 80 },
  { id: 'amulette', name: 'Amulette du temps', slot: 'bijou', text: 'Compétence 20 % plus vite', mods: { skillCooldown: -0.2 }, forge: 2, cost: 180 },
  { id: 'talisman', name: 'Talisman de vie', slot: 'bijou', text: 'Régénère sa vie en combat', mods: { regen: 0.02 }, forge: 3, cost: 320 },
  // Trouvés seulement en donjon.
  { id: 'croc', name: 'Croc de Vharn', slot: 'arme', family: 'epee', text: '+30 % dégâts, +10 % de vie', mods: { damage: 0.3, hp: 0.1 } },
  { id: 'couronne', name: 'Couronne de Morvath', slot: 'armure', text: '+35 % de vie, compétence 20 % plus vite', mods: { hp: 0.35, skillCooldown: -0.2 } },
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

export const HERO_LEVELS = [0, 60, 160, 320, 520, 780, 1100, 1500];   // expérience requise par niveau
export const PLAYER_LEVELS = [0, 40, 180, 420];
export const FORGE_UPGRADES = [ { level: 2, player: 3, cost: 150 }, { level: 3, player: 4, cost: 350 } ];
export const UNLOCK = { forge: 2 };

export interface Owned { uid: number; id: string; by: HeroKind | null }
export interface Save {
  v: 1;
  gold: number;
  xp: number;                                   // commune au joueur et à ses héros
  talents: Record<HeroKind, string[]>;
  passives: Record<HeroKind, string[]>;         // passives équipées
  active: Record<HeroKind, string>;             // compétence principale choisie
  items: Owned[];
  forge: number;
  cleared: number[];                            // donjons terminés au moins une fois
  recruited: HeroKind[];
  party: HeroKind[];                            // ceux qui partent en expédition
}

const perHero = <T>(make: (h: HeroKind) => T) => Object.fromEntries(HEROES.map(h => [h, make(h)])) as Record<HeroKind, T>;

export const newSave = (): Save => ({
  v: 1, gold: 0, xp: 0, items: [], forge: 1, cleared: [],
  talents: perHero(() => []), passives: perHero(() => []), active: perHero(h => ACTIVES[h][0].id),
  recruited: [...DEFAULT_PARTY], party: [...DEFAULT_PARTY],
});

// Ne garde que des talents connus, dont le précédent de la voie est appris.
const validTalents = (h: HeroKind, ids: string[] = []) =>
  TREES[h].flatMap(b => {
    const end = b.nodes.findIndex(n => !ids.includes(n.id));
    return b.nodes.slice(0, end < 0 ? b.nodes.length : end).map(n => n.id);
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
      talents: perHero(h => validTalents(h, old.talents?.[h])),
      passives: perHero(h => (old.passives?.[h] ?? []).filter(id => PASSIVES[h].some(p => p.id === id)).slice(0, PASSIVE_LEVELS.length)),
      active: perHero(h => ACTIVES[h].find(a => a.id === old.active?.[h])?.id ?? ACTIVES[h][0].id),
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

export function canLearn(s: Save, hero: HeroKind, id: string) {
  if (freePoints(s, hero) <= 0 || s.talents[hero].includes(id)) return false;
  return TREES[hero].some(b => {
    const i = b.nodes.findIndex(n => n.id === id);
    return i >= 0 && (i === 0 || s.talents[hero].includes(b.nodes[i - 1].id));
  });
}
export function learn(s: Save, hero: HeroKind, id: string) {
  if (canLearn(s, hero, id)) s.talents[hero].push(id);
}
export const resetTalents = (s: Save, hero: HeroKind) => { s.talents[hero] = []; };

export const passiveSlots = (s: Save) => PASSIVE_LEVELS.filter(l => heroLevel(s) >= l).length;
export function togglePassive(s: Save, hero: HeroKind, id: string) {
  const worn = s.passives[hero];
  if (worn.includes(id)) s.passives[hero] = worn.filter(p => p !== id);
  else if (worn.length < passiveSlots(s) && PASSIVES[hero].some(p => p.id === id)) worn.push(id);
}
export function chooseActive(s: Save, hero: HeroKind, id: string) {
  const i = ACTIVES[hero].findIndex(a => a.id === id);
  if (i === 0 || (i === 1 && heroLevel(s) >= ALT_LEVEL)) s.active[hero] = id;
}
export const activeOf = (s: Save, hero: HeroKind) => ACTIVES[hero].find(a => a.id === s.active[hero])!;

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
  const total: Required<Mods> = { ...noPerks(), hp: 0, damage: 0, heal: 0, cooldown: 0, range: 0, power: 0, skillCooldown: 0 };
  const sources = [
    ...TREES[hero].flatMap(b => b.nodes).filter(n => s.talents[hero].includes(n.id)).map(n => n.mods),
    ...PASSIVES[hero].filter(p => s.passives[hero].includes(p.id)).map(p => p.mods),
    ...s.items.filter(o => o.by === hero).map(o => item(o.id).mods),
  ];
  for (const mods of sources) for (const [key, value] of Object.entries(mods)) total[key as keyof Mods] += value;
  return total;
}

// La force des héros pour une expédition : niveau (+8 % par niveau), talents, passives et équipement.
export function runFor(s: Save, dungeon: number): Run {
  const run = baseRun(dungeon, s.party);
  const bonus = (heroLevel(s) - 1) * 0.08;
  for (const hero of HEROES) {
    const m = modsFor(s, hero), st = run.stats[hero], active = activeOf(s, hero);
    st.hp = Math.round(st.hp * (1 + bonus + m.hp));
    st.damage = Math.round(st.damage * (1 + bonus + m.damage));
    if (st.heal) st.heal = Math.round(st.heal * (1 + bonus + m.heal));
    st.cooldown = +(st.cooldown * (1 + m.cooldown)).toFixed(3);
    st.range += m.range;
    run.actives[hero] = active.id;
    run.power[hero] = {
      skill: +(active.power * (1 + m.power)).toFixed(1),
      cooldown: +(active.cooldown * Math.max(0.4, 1 + m.skillCooldown)).toFixed(2),
    };
    for (const key of Object.keys(run.perks[hero]) as (keyof Perks)[]) run.perks[hero][key] = m[key];
    run.perks[hero].armor = Math.min(0.6, m.armor);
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
