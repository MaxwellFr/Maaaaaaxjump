// Les héros : ils ne descendent pas dans l'arène, mais commandent l'armée.
// Des passifs qui valent pour les quatre combattants et un ultime à déclencher.
import type { RaceId } from './config.ts';

export type CommanderId = 'aldara' | 'grom' | 'kitsa' | 'elderion' | 'baruk';

export interface ArmyMods { hp?: number; damage?: number; heal?: number; armor?: number; regen?: number; cooldown?: number; skillCooldown?: number; power?: number; crit?: number; lifesteal?: number }
export interface ArmyPassive { id: string; name: string; text: string; mods: ArmyMods }
export interface Commander {
  id: CommanderId;
  name: string;
  title: string;
  race: RaceId;
  color: string;
  passive: ArmyPassive;                    // toujours actif
  choices: [ArmyPassive, ArmyPassive];     // une au choix, dès le niveau 3
  ult: { id: string; name: string; text: string };
  level: number;                           // niveau du joueur requis
  gold: number;
}

const p = (id: string, name: string, text: string, mods: ArmyMods): ArmyPassive => ({ id, name, text, mods });

export const CHOICE_LEVEL = 3;
export const COMMANDERS: Commander[] = [
  {
    id: 'aldara', name: 'Reine Aldara', title: 'La Stratège', race: 'humain', color: '#3d6fd0', level: 1, gold: 0,
    passive: p('discipline', 'Discipline', 'Compétences 10 % plus vite', { skillCooldown: -0.1 }),
    choices: [p('phalange', 'Phalange', '+10 % de vie', { hp: 0.1 }), p('tactique', 'Tactique', 'Compétences +15 %', { power: 0.15 })],
    ult: { id: 'jugement_royal', name: 'Étendard royal', text: 'Soigne l’armée de moitié et la protège 5 secondes.' },
  },
  {
    id: 'grom', name: 'Grom Fend-Crâne', title: 'Le Seigneur de guerre', race: 'orc', color: '#4f8f2f', level: 2, gold: 300,
    passive: p('soif', 'Soif de sang', '+9 % de dégâts', { damage: 0.09 }),
    choices: [p('pillage', 'Pillage', 'Vole 8 % de la vie', { lifesteal: 0.08 }), p('brutalite', 'Brutalité', '10 % de coups doubles', { crit: 0.1 })],
    ult: { id: 'waaagh', name: 'Cri de la horde', text: 'L’armée frappe bien plus fort pendant 8 secondes et frappe tout de suite.' },
  },
  {
    id: 'kitsa', name: 'Kitsa aux Neuf Queues', title: 'L’Illusionniste', race: 'vulpe', color: '#d9661f', level: 3, gold: 600,
    passive: p('agilite', 'Pas de renard', 'Attaques 8 % plus vite', { cooldown: -0.08 }),
    choices: [p('astuce', 'Astuce', '10 % de coups doubles', { crit: 0.1 }), p('fuite', 'Esquive', '-8 % de dégâts subis', { armor: 0.08 })],
    ult: { id: 'mirage', name: 'Mirage', text: 'Toutes les compétences sont aussitôt prêtes.' },
  },
  {
    id: 'elderion', name: 'Elderion l’Ancien', title: 'Le Gardien du Bois', race: 'sylvain', color: '#2f9a7a', level: 3, gold: 900,
    passive: p('seve_ancienne', 'Sève ancienne', 'L’armée régénère sa vie', { regen: 0.007 }),
    choices: [p('harmonie', 'Harmonie', '+15 % de soins', { heal: 0.15 }), p('canopee', 'Canopée', 'Compétences 10 % plus vite', { skillCooldown: -0.1 })],
    ult: { id: 'foret', name: 'Forêt vivante', text: 'Immobilise tous les ennemis et régénère l’armée.' },
  },
  {
    id: 'baruk', name: 'Baruk le Patriarche', title: 'La Montagne', race: 'ted', color: '#8a5a34', level: 4, gold: 1200,
    passive: p('tanniere', 'Tanière', '-8 % de dégâts subis', { armor: 0.08 }),
    choices: [p('griffes', 'Griffes', '+8 % de dégâts', { damage: 0.08 }), p('graisse', 'Réserves', '+12 % de vie', { hp: 0.12 })],
    ult: { id: 'rugissement', name: 'Rugissement', text: 'Blesse et étourdit tous les ennemis, puis protège l’armée.' },
  },
];
export const commander = (id: string) => COMMANDERS.find(c => c.id === id) ?? COMMANDERS[0];
