export type HeroKind = 'chef' | 'patissiere';
export type EnemyKind = 'tomate' | 'brocoli' | 'oignon';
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
}

export const STATS: Record<Kind, Stats> = {
  chef:       { name: 'Chef Marmite', hp: 320, speed: 3.6, range: 0.3, damage: 22, cooldown: 0.8, radius: 0.55 },
  patissiere: { name: 'Praline',      hp: 170, speed: 3.9, range: 4.5, damage: 9,  cooldown: 1.1, radius: 0.45, heal: 26 },
  tomate:     { name: 'Tomate',       hp: 55,  speed: 2.4, range: 0.2, damage: 14, cooldown: 1.0, radius: 0.45 },
  brocoli:    { name: 'Brocoli',      hp: 130, speed: 1.5, range: 0.3, damage: 27, cooldown: 1.5, radius: 0.6 },
  oignon:     { name: 'Roi Oignon',   hp: 650, speed: 1.2, range: 0.4, damage: 45, cooldown: 1.8, radius: 1.15 },
};

export const WAVES: EnemyKind[][] = [
  ['tomate', 'tomate'],
  ['tomate', 'tomate', 'brocoli'],
  ['brocoli', 'tomate', 'tomate', 'brocoli', 'tomate'],
  ['oignon', 'tomate', 'tomate'],
];

export const SKILLS = {
  chef:       { label: 'Provoquer', cooldown: 10, duration: 4 },
  patissiere: { label: 'Tournée générale', cooldown: 14, amount: 60 },
};

export const SLAM = { every: 6, warning: 1.4, radius: 2.6, damage: 70 };
export const ARENA = { x: 8, z: 4.5 };
