import type { ThemeName } from './themes.ts';

export type HeroKind = 'gardien' | 'pretresse' | 'mage' | 'rodeuse' | 'barbare' | 'voleuse';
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
  barbare:   { name: 'Brakka la Furie',    hp: 260, speed: 3.7, range: 0.4, damage: 34,  cooldown: 1.3, radius: 0.55 },
  voleuse:   { name: 'Nyx l’Ombre',        hp: 165, speed: 5,   range: 0.2, damage: 16,  cooldown: 0.5, radius: 0.45 },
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
  unique: string;         // objet offert à la première victoire
  rooms: string[];
  waves: EnemyKind[][];
}

export const DUNGEONS: Dungeon[] = [
  {
    name: 'Le repaire de Vharn', intro: 'Un dragon s’est installé sous les ruines.', theme: 'cour', level: 1,
    hp: 1, damage: 1, reward: 1, unique: 'croc',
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

// Les salles se suivent de gauche à droite, tous les SPAN unités.
export const SPAN = 22;
export const TRAVEL = { rest: 1.2, walk: 3.8, entrance: 2.2 };

export const SKILLS: Record<HeroKind, { label: string; cooldown: number }> = {
  gardien:   { label: 'Provocation', cooldown: 10 },
  pretresse: { label: 'Lumière', cooldown: 14 },
  mage:      { label: 'Pluie de feu', cooldown: 12 },
  rodeuse:   { label: 'Tir perçant', cooldown: 8 },
  barbare:   { label: 'Tourbillon', cooldown: 9 },
  voleuse:   { label: 'Frappe de l’ombre', cooldown: 8 },
};
// Force de base de chaque compétence (secondes de provocation, soin, dégâts).
export const POWER: Record<HeroKind, number> = { gardien: 4, pretresse: 60, mage: 45, rodeuse: 120, barbare: 70, voleuse: 100 };
export const PARTY_SIZE = 4;
export const DEFAULT_PARTY: HeroKind[] = ['gardien', 'pretresse', 'mage', 'rodeuse'];

export const SLAM = { every: 6, warning: 1.4, radius: 2.6, damage: 75 };
export const ARENA = { x: 8, z: 4.5 };
