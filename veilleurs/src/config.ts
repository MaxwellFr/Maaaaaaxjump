export type HeroKind = 'gardien' | 'pretresse' | 'mage' | 'rodeuse';
export type EnemyKind = 'squelette' | 'brute' | 'dragon';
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
  squelette:   { name: 'Squelette',            hp: 65,  speed: 2.5, range: 0.2, damage: 18, cooldown: 1.0, radius: 0.42 },
  brute:     { name: 'Brute squelette',                hp: 210, speed: 1.6, range: 0.3, damage: 39, cooldown: 1.5, radius: 0.62 },
  dragon:    { name: 'Vharn le Cendré',    hp: 1300, speed: 1.1, range: 0.9, damage: 62, cooldown: 1.8, radius: 1.2 },
};

export const WAVES: EnemyKind[][] = [
  ['squelette', 'squelette', 'squelette'],
  ['squelette', 'brute', 'squelette', 'squelette'],
  ['brute', 'squelette', 'squelette', 'brute', 'squelette', 'squelette'],
  ['dragon', 'squelette', 'squelette'],
];

// Un lieu par vague.
export const STAGES = ['La cour des bannières', 'La crypte oubliée', 'La salle du trésor', 'L’antre de Vharn'];
// Les salles se suivent de gauche à droite, tous les SPAN unités.
export const SPAN = 22;
export const TRAVEL = { rest: 1.2, walk: 3.8, entrance: 1.6 };

export const SKILLS: Record<HeroKind, { label: string; cooldown: number }> = {
  gardien:   { label: 'Provocation', cooldown: 10 },
  pretresse: { label: 'Lumière', cooldown: 14 },
  mage:      { label: 'Pluie de feu', cooldown: 12 },
  rodeuse:   { label: 'Tir perçant', cooldown: 8 },
};
export const POWER = { tauntSeconds: 4, heal: 60, fire: 45, pierce: 120 };

export const SLAM = { every: 6, warning: 1.4, radius: 2.6, damage: 75 };
export const ARENA = { x: 8, z: 4.5 };
