// Ambiances de donjon. Un niveau en utilise une seule, pour toutes ses salles.
// Les autres sont prêtes pour les prochains niveaux.
export const THEMES = {
  cour:   { sky: 0x141826, flame: 0xff8a33, floor: 0xffffff },
  crypte: { sky: 0x0b1416, flame: 0x4dffb0, floor: 0x8fb5a8 },
  tresor: { sky: 0x1d1608, flame: 0xffd24a, floor: 0xf2d9a0 },
  antre:  { sky: 0x2a0d0a, flame: 0xff3b1f, floor: 0xd98a72 },
};
export type ThemeName = keyof typeof THEMES;
