import type { ThemeName } from './themes.ts';

// La classe décide des objets qu'on peut porter ; chaque personnage a ses propres talents et compétences.
export type ClassId = 'gardien' | 'pretresse' | 'mage' | 'rodeuse' | 'barbare' | 'voleuse';
export type HeroKind = ClassId | 'paladin' | 'druide' | 'necro' | 'chasseur' | 'berserk' | 'duelliste';
export const CLASS: Record<HeroKind, ClassId> = {
  gardien: 'gardien', paladin: 'gardien', pretresse: 'pretresse', druide: 'pretresse', mage: 'mage', necro: 'mage',
  rodeuse: 'rodeuse', chasseur: 'rodeuse', barbare: 'barbare', berserk: 'barbare', voleuse: 'voleuse', duelliste: 'voleuse',
};
// La race apporte un passif et décide des bijoux (colliers et bagues) qu'on peut porter.
export type RaceId = 'humain' | 'orc' | 'vulpe' | 'sylvain' | 'ted';
export const RACE: Record<HeroKind, RaceId> = {
  gardien: 'humain', pretresse: 'humain', mage: 'humain',
  barbare: 'orc', duelliste: 'orc', necro: 'orc',
  voleuse: 'vulpe', chasseur: 'vulpe',
  rodeuse: 'sylvain', druide: 'sylvain',
  paladin: 'ted', berserk: 'ted',
};
export const RACE_NAMES: Record<RaceId, string> = { humain: 'Humain', orc: 'Orc', vulpe: 'Vulpes', sylvain: 'Sylvain', ted: 'Teds' };
export const CLASS_NAMES: Record<ClassId, string> = {
  gardien: 'Gardien', pretresse: 'Soigneur', mage: 'Mage', rodeuse: 'Tireur', barbare: 'Barbare', voleuse: 'Voleur',
};
export type EnemyKind = 'squelette' | 'brute' | 'dragon' | 'liche';
export const isBoss = (kind: Kind) => kind === 'dragon' || kind === 'liche';
export type Kind = HeroKind | EnemyKind;

export interface Stats {
  name: string;
  hp: number;
  speed: number;      // unités par seconde
  range: number;      // distance entre les bords des deux unités
  damage: number;
  cooldown: number;   // secondes entre deux actions
  radius: number;
  heal?: number;
  bolt?: number;      // couleur du projectile (attaque à distance)
}

export const STATS: Record<Kind, Stats> = {
  gardien:   { name: 'Aldric le Gardien',  hp: 340, speed: 3.5, range: 0.3, damage: 20, cooldown: 0.8, radius: 0.55 },
  pretresse: { name: 'Sœur Ysolde',        hp: 170, speed: 3.8, range: 4.5, damage: 8,  cooldown: 1.1, radius: 0.45, heal: 26, bolt: 0xfff2a8 },
  mage:      { name: 'Orwen l’Arcaniste', hp: 140, speed: 3.6, range: 5,   damage: 30, cooldown: 1.6, radius: 0.45, bolt: 0x8a6bff },
  rodeuse:   { name: 'Lyra la Rôdeuse',    hp: 180, speed: 4.2, range: 5.5, damage: 17, cooldown: 0.9, radius: 0.45, bolt: 0xe8d3a0 },
  barbare:   { name: 'Brakka la Furie',    hp: 240, speed: 3.7, range: 0.4, damage: 29,  cooldown: 1.3, radius: 0.55 },
  voleuse:   { name: 'Nyx l’Ombre',        hp: 180, speed: 5,   range: 0.2, damage: 17,  cooldown: 0.5, radius: 0.45 },
  paladin:   { name: 'Dame Ilse',          hp: 265, speed: 3.6, range: 0.3, damage: 23, cooldown: 0.8, radius: 0.55 },
  druide:    { name: 'Frère Aubin',        hp: 185, speed: 3.8, range: 4.5, damage: 11, cooldown: 0.9, radius: 0.45, heal: 20, bolt: 0x9cff7a },
  necro:     { name: 'Sélène la Pâle',     hp: 165, speed: 3.6, range: 4.5, damage: 24, cooldown: 1.4, radius: 0.45, bolt: 0x6affd0 },
  chasseur:  { name: 'Kaël le Traqueur',   hp: 205, speed: 4.2, range: 4.5, damage: 13, cooldown: 0.65, radius: 0.45, bolt: 0xffb36a },
  berserk:   { name: 'Thorgar Brise-Roc',  hp: 245, speed: 3.5, range: 0.4, damage: 26, cooldown: 1.3, radius: 0.55 },
  duelliste: { name: 'Vesper la Lame',     hp: 190, speed: 4.6, range: 0.2, damage: 21, cooldown: 0.65, radius: 0.45 },
  squelette:   { name: 'Squelette',            hp: 65,  speed: 2.5, range: 0.2, damage: 18, cooldown: 1.0, radius: 0.42 },
  brute:     { name: 'Brute squelette',                hp: 210, speed: 1.6, range: 0.3, damage: 39, cooldown: 1.5, radius: 0.62 },
  liche:     { name: 'Morvath la Liche',   hp: 1150, speed: 1.2, range: 4.5, damage: 42,  cooldown: 1.7, radius: 0.8, bolt: 0x9bff5a },
  dragon:    { name: 'Vharn le Cendré',    hp: 1300, speed: 1.1, range: 0.9, damage: 62, cooldown: 1.8, radius: 1.2 },
};

export interface Dungeon {
  name: string;
  intro: string;
  theme: ThemeName;
  level: number;          // niveau conseillé
  hp: number;             // multiplicateurs des ennemis
  damage: number;
  reward: number;         // multiplicateur des récompenses
  tune: number[];   // force des ennemis, niveau par niveau (réglée avec tools/campaign.mjs)
  unique: string;         // objet offert à la première victoire
  rooms: string[];
  waves: EnemyKind[][];
}

export const DUNGEONS: Dungeon[] = [
  {
    name: 'Le repaire de Vharn', intro: 'Un dragon s’est installé sous les ruines.', theme: 'cour', level: 1,
    hp: 1, damage: 1, reward: 1, unique: 'croc',
    tune: [0.82, 1.32, 0.85, 0.95, 0.91],
    rooms: ['La cour des bannières', 'La réserve', 'La galerie effondrée', 'L’antre de Vharn'],
    waves: [
      ['squelette', 'squelette', 'squelette'],
      ['squelette', 'brute', 'squelette', 'squelette'],
      ['brute', 'squelette', 'squelette', 'brute', 'squelette', 'squelette'],
      ['dragon', 'squelette', 'squelette'],
    ],
  },
  {
    name: 'La crypte oubliée', intro: 'Morvath relève les morts. Venez bien équipés.', theme: 'crypte', level: 3,
    hp: 1.35, damage: 1.3, reward: 1.7, unique: 'couronne',
    tune: [1.69, 1.39, 1.22, 1.17, 1.33],
    rooms: ['Le vestibule', 'L’ossuaire', 'La nef brisée', 'Le trône de Morvath'],
    waves: [
      ['squelette', 'squelette', 'squelette', 'squelette'],
      ['brute', 'squelette', 'squelette', 'brute'],
      ['brute', 'brute', 'squelette', 'squelette', 'squelette', 'squelette'],
      ['liche', 'brute', 'squelette', 'squelette'],
    ],
  },
];
export const ROOM_COUNT = 4;

// Chaque chapitre (donjon) compte cinq niveaux ; le dernier affronte le boss.
// `waves` désigne les salles du donjon rejouées dans le niveau.
export const LEVELS = [
  { scale: 0.6, waves: [0, 0, 1] },
  { scale: 0.7, waves: [0, 1, 1] },
  { scale: 0.8, waves: [0, 1, 2] },
  { scale: 0.9, waves: [0, 1, 2, 2] },
  { scale: 1, waves: [0, 1, 2, 3] },
];
export const BOSS_LEVEL = LEVELS.length - 1;

// Les salles se suivent de gauche à droite, tous les SPAN unités.
export const SPAN = 22;
export const TRAVEL = { rest: 1.2, walk: 3.8, entrance: 2.2 };

// Compétences principales (le bouton à l'écran). La première est connue d'emblée,
// la seconde s'apprend au niveau ALT_LEVEL ; `power` dépend de la compétence.
// `effect` désigne ce qui se passe en combat quand l'identifiant ne le dit pas.
export interface Active { id: string; name: string; help: string; cooldown: number; power: number; effect?: string }
export const ALT_LEVEL = 3;
export const ACTIVES: Record<HeroKind, [Active, Active]> = {
  gardien: [
    { id: 'provocation', name: 'Provocation', help: 'Les ennemis attaquent le gardien pendant quelques secondes.', cooldown: 10, power: 4 },
    { id: 'bouclier', name: 'Bouclier sacré', help: 'Tout le groupe subit deux fois moins de dégâts.', cooldown: 16, power: 5 },
  ],
  pretresse: [
    { id: 'lumiere', name: 'Lumière', help: 'Soigne tout le groupe.', cooldown: 14, power: 60 },
    { id: 'renaissance', name: 'Renaissance', help: 'Relève un héros tombé, sinon soigne beaucoup le plus blessé.', cooldown: 24, power: 110 },
  ],
  mage: [
    { id: 'pluie', name: 'Pluie de feu', help: 'Frappe tous les ennemis.', cooldown: 12, power: 45 },
    { id: 'nova', name: 'Nova de givre', help: 'Gèle tous les ennemis sur place.', cooldown: 16, power: 20 },
  ],
  rodeuse: [
    { id: 'percant', name: 'Tir perçant', help: 'Un carreau dévastateur sur une cible.', cooldown: 8, power: 120 },
    { id: 'paralysie', name: 'Carreau paralysant', help: 'Blesse une cible et l’immobilise longtemps.', cooldown: 11, power: 55 },
  ],
  barbare: [
    { id: 'tourbillon', name: 'Tourbillon', help: 'Frappe tous les ennemis proches.', cooldown: 9, power: 70 },
    { id: 'cri', name: 'Cri de guerre', help: 'Tout le groupe frappe bien plus fort.', cooldown: 18, power: 6 },
  ],
  voleuse: [
    { id: 'ombre', name: 'Frappe de l’ombre', help: 'Bondit sur une cible et la frappe fort.', cooldown: 8, power: 100 },
    { id: 'lames', name: 'Danse des lames', help: 'Frappe les trois ennemis les plus faibles.', cooldown: 10, power: 55 },
  ],
  paladin: [
    { id: 'jugement', name: 'Jugement', help: 'Frappe les ennemis proches et soigne un peu le groupe.', cooldown: 11, power: 60 },
    { id: 'egide', name: 'Égide', help: 'Tout le groupe subit deux fois moins de dégâts.', cooldown: 18, power: 6, effect: 'bouclier' },
  ],
  druide: [
    { id: 'germes', name: 'Germes de vie', help: 'Le groupe régénère sa vie pendant quelques secondes.', cooldown: 14, power: 7 },
    { id: 'ronces', name: 'Ronces', help: 'Immobilise et blesse tous les ennemis.', cooldown: 17, power: 18, effect: 'nova' },
  ],
  necro: [
    { id: 'drain', name: 'Drain d’âmes', help: 'Frappe tous les ennemis et rend la vie au groupe.', cooldown: 13, power: 30 },
    { id: 'faux', name: 'Faux spectrale', help: 'Frappe les trois ennemis les plus faibles.', cooldown: 10, power: 65, effect: 'lames' },
  ],
  chasseur: [
    { id: 'volee', name: 'Volée', help: 'Frappe les trois ennemis les plus faibles.', cooldown: 9, power: 60, effect: 'lames' },
    { id: 'machoires', name: 'Piège à mâchoires', help: 'Blesse une cible et l’immobilise longtemps.', cooldown: 10, power: 50, effect: 'paralysie' },
  ],
  berserk: [
    { id: 'seisme', name: 'Séisme', help: 'Frappe et étourdit les ennemis proches.', cooldown: 13, power: 45 },
    { id: 'hurlement', name: 'Hurlement', help: 'Tout le groupe frappe bien plus fort.', cooldown: 18, power: 6, effect: 'cri' },
  ],
  duelliste: [
    { id: 'estocade', name: 'Estocade', help: 'Bondit sur une cible et la frappe fort.', cooldown: 7, power: 85, effect: 'ombre' },
    { id: 'eventail', name: 'Éventail de lames', help: 'Frappe les trois ennemis les plus faibles.', cooldown: 10, power: 55, effect: 'lames' },
  ],
};
export const effectOf = (hero: HeroKind, id: string) => ACTIVES[hero].find(a => a.id === id)?.effect ?? id;
export const PARTY_SIZE = 4;
export const DEFAULT_PARTY: HeroKind[] = ['gardien', 'pretresse', 'mage', 'rodeuse'];

export const SLAM = { every: 6, warning: 1.4, radius: 2.6, damage: 75 };
export const ARENA = { x: 8, z: 4.5 };
