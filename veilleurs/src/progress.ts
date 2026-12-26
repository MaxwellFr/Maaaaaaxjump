// Progression : sauvegarde, niveaux, talents, équipement, forge. Aucun affichage ici.
import { ACTIVES, ALT_LEVEL, BOSS_LEVEL, CLASS, RACE, RACE_NAMES, DEFAULT_PARTY, DUNGEONS, LEVELS, PARTY_SIZE } from './config.ts';
import type { ClassId, HeroKind, RaceId } from './config.ts';
import { baseRun, noPerks } from './sim.ts';
import type { Perks, Run } from './sim.ts';
import { CHOICE_LEVEL, COMMANDERS, commander } from './commanders.ts';
import type { ArmyMods, CommanderId } from './commanders.ts';

export const HEROES: HeroKind[] = [...DEFAULT_PARTY, 'barbare', 'voleuse', 'paladin', 'druide', 'necro', 'chasseur', 'berserk', 'duelliste'];

// Recrues de la taverne.
export const RECRUITS: Partial<Record<HeroKind, { gold: number; level: number }>> = {
  rodeuse:   { gold: 200, level: 2 },
  barbare: { gold: 200, level: 2 },
  voleuse: { gold: 350, level: 3 },
  druide: { gold: 450, level: 3 }, chasseur: { gold: 450, level: 3 },
  paladin: { gold: 700, level: 4 }, necro: { gold: 700, level: 4 }, berserk: { gold: 900, level: 4 }, duelliste: { gold: 900, level: 4 },
};
export const ROLES: Record<HeroKind, string> = {
  gardien: 'Encaisse les coups et protège le groupe.',
  pretresse: 'Soigne les alliés vers qui tu la glisses.',
  mage: 'Fragile, mais frappe tous les ennemis.',
  rodeuse: 'Tire de très loin sur les cibles solides.',
  barbare: 'Frappe lourdement tout ce qui l’entoure.',
  voleuse: 'Bondit sur une proie et l’achève.',
  paladin: 'Gardienne offensive : moins solide, mais frappe et soigne.',
  druide: 'Soins plus faibles mais rapides, et sur la durée.',
  necro: 'Moins de puissance brute, mais rend la vie au groupe.',
  chasseur: 'Tire très vite, de moins loin.',
  berserk: 'Plus résistant, étourdit ce qui l’entoure.',
  duelliste: 'Moins mobile, frappe plus fort sur la durée.',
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
  paladin: [
    { name: 'Lumière', nodes: [t('onction', 'Onction', 'Compétence +30 %', { power: 0.3 }), t('carillon', 'Carillon', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('apotheose', 'Apothéose', 'La compétence soigne aussi le groupe', { surge: 0.12 })] },
    { name: 'Châtiment', nodes: [t('marteau', 'Marteau', '+25 % de dégâts', { damage: 0.25 }), t('onde', 'Onde sacrée', 'Ses coups touchent les voisins', { splash: 0.4 }), t('sentence', 'Verdict', 'Exécute les blessés', { execute: 0.7 })] },
    { name: 'Serment', nodes: [t('heaume', 'Ferveur', '+20 % de vie', { hp: 0.2 }), t('dime', 'Dîme', 'Vole 15 % de la vie', { lifesteal: 0.15 }), t('etendard', 'Étendard', 'Le groupe frappe 8 % plus fort', { aura: 0.08 })] },
  ],
  druide: [
    { name: 'Sève', nodes: [t('seve', 'Sève', '+25 % de soins', { heal: 0.25 }), t('racines', 'Racines', 'Soigne aussi un 2e allié', { echo: 0.45 }), t('grandarbre', 'Grand arbre', '+35 % de soins', { heal: 0.35 })] },
    { name: 'Épines', nodes: [t('dard', 'Dard', '+35 % de dégâts', { damage: 0.35 }), t('essaim', 'Essaim', 'Ses tirs rebondissent', { chain: 0.5 }), t('venin', 'Venin', 'Ses tirs ralentissent', { slow: 2 })] },
    { name: 'Saisons', nodes: [t('printemps', 'Printemps', 'Compétence +30 %', { power: 0.3 }), t('ete', 'Été', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('renouveau', 'Renouveau', 'Relève un allié par salle', { revive: 0.3 })] },
  ],
  necro: [
    { name: 'Âmes', nodes: [t('moisson', 'Moisson', 'Compétence +30 %', { power: 0.3 }), t('glas', 'Glas', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('legion', 'Légion', 'Compétence +50 %', { power: 0.5 })] },
    { name: 'Peste', nodes: [t('miasme', 'Miasme', '+25 % de dégâts', { damage: 0.25 }), t('contagion', 'Contagion', 'Ses tirs rebondissent', { chain: 0.6 }), t('putride', 'Putréfaction', 'Ses tirs explosent', { splash: 0.45 })] },
    { name: 'Pacte', nodes: [t('os', 'Armure d’os', '-15 % de dégâts subis', { armor: 0.15 }), t('sangnoir', 'Sang noir', 'Vole 20 % de la vie', { lifesteal: 0.2 }), t('phylactere', 'Phylactère', 'Survit une fois par salle', { second: 0.4 })] },
  ],
  chasseur: [
    { name: 'Cadence', nodes: [t('nerf', 'Nerf', 'Tire 15 % plus vite', { cooldown: -0.15 }), t('salve', 'Salve', 'Les traits rebondissent', { chain: 0.5 }), t('frenesie', 'Frénésie', 'Tire 20 % plus vite', { cooldown: -0.2 })] },
    { name: 'Traque', nodes: [t('pointe', 'Pointe barbelée', '+25 % de dégâts', { damage: 0.25 }), t('flair', 'Flair', 'Coups doubles (1 sur 4)', { crit: 0.25 }), t('curee', 'Curée', 'Chaque mort recharge (3 s)', { haste: 3 })] },
    { name: 'Bivouac', nodes: [t('peaux', 'Peaux', '+25 % de vie', { hp: 0.25 }), t('filet', 'Filet', 'Ses tirs ralentissent', { slow: 2 }), t('meute', 'Chef de meute', 'Le groupe frappe 8 % plus fort', { aura: 0.08 })] },
  ],
  berserk: [
    { name: 'Roc', nodes: [t('granit', 'Granit', '+25 % de vie', { hp: 0.25 }), t('ecorce', 'Écorce', '-15 % de dégâts subis', { armor: 0.15 }), t('montagne', 'Montagne', 'Renvoie 25 % des coups', { thorns: 0.25 })] },
    { name: 'Folie', nodes: [t('colere', 'Colère', '+25 % de dégâts', { damage: 0.25 }), t('transe', 'Transe', 'Plus blessé, plus fort', { enrage: 0.5 }), t('massacre', 'Massacre', 'Ses coups fauchent', { splash: 0.5 })] },
    { name: 'Tonnerre', nodes: [t('echo2', 'Grondement', 'Compétence +30 %', { power: 0.3 }), t('replique', 'Réplique', 'Compétence 20 % plus vite', { skillCooldown: -0.2 }), t('cataclysme', 'Cataclysme', 'Compétence +50 %', { power: 0.5 })] },
  ],
  duelliste: [
    { name: 'Fleuret', nodes: [t('tierce', 'Tierce', '+25 % de dégâts', { damage: 0.25 }), t('riposte2', 'Contre', 'Renvoie 25 % des coups', { thorns: 0.25 }), t('botte', 'Botte secrète', 'Coups doubles (1 sur 4)', { crit: 0.25 })] },
    { name: 'Panache', nodes: [t('allonge', 'Allonge', 'Frappe 15 % plus vite', { cooldown: -0.15 }), t('feinte', 'Feinte', '-20 % de dégâts subis', { armor: 0.2 }), t('bravoure', 'Bravoure', 'Chaque mort recharge (3 s)', { haste: 3 })] },
    { name: 'Sang-froid', nodes: [t('souplesse', 'Souplesse', '+25 % de vie', { hp: 0.25 }), t('saignee', 'Saignée', 'Vole 20 % de la vie', { lifesteal: 0.2 }), t('dernier', 'Dernier mot', 'Survit une fois par salle', { second: 0.4 })] },
  ],
};

// Passives : une à équiper dès le niveau 2, une seconde au niveau 5.
// Les deux premiers talents d'une voie ont trois rangs, le dernier un seul.
export const maxRank = (tier: number) => (tier < 2 ? 3 : 1);
export const POINTS_PER_LEVEL = 2;
export const rankOf = (s: Save, hero: HeroKind, id: string) => s.talents[hero].filter(t => t === id).length;

export const MAX_SKILL = 5;
export const skillLevel = (s: Save, id: string) => s.ranks[id] ?? 1;
export const skillCost = (s: Save, id: string) => skillLevel(s, id) * 60;
export const activeBoost = (level: number) => 1 + (level - 1) * 0.12;
export const passiveBoost = (level: number) => 1 + (level - 1) * 0.15;

export const PASSIVE_LEVELS = [2, 5];
export const PASSIVES: Record<HeroKind, Talent[]> = {
  gardien: [t('garde', 'Garde haute', '-12 % de dégâts subis', { armor: 0.12 }), t('pointes', 'Armure à pointes', 'Renvoie 20 % des coups', { thorns: 0.2 }), t('vigueur', 'Vigueur', 'Régénère sa vie', { regen: 0.015 })],
  pretresse: [t('halo', 'Halo', 'Régénère sa vie', { regen: 0.02 }), t('partage', 'Partage', 'Soigne aussi un 2e allié', { echo: 0.3 }), t('sagesse', 'Sagesse', 'Compétence 15 % plus vite', { skillCooldown: -0.15 })],
  mage: [t('etincelle', 'Étincelle', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('givre', 'Givre', 'Ses tirs ralentissent', { slow: 1.5 }), t('barriere', 'Barrière', '-20 % de dégâts subis', { armor: 0.2 })],
  rodeuse: [t('chasse', 'Instinct', 'Exécute les blessés', { execute: 0.4 }), t('leste', 'Pas léger', '-15 % de dégâts subis', { armor: 0.15 }), t('adresse', 'Adresse', 'Coups doubles (1 sur 6)', { crit: 0.17 })],
  barbare: [t('vampire', 'Morsure', 'Vole 12 % de la vie', { lifesteal: 0.12 }), t('cuirasse', 'Cicatrices', '-15 % de dégâts subis', { armor: 0.15 }), t('brute', 'Brutalité', '+15 % de dégâts', { damage: 0.15 })],
  voleuse: [t('sournois', 'Coup sournois', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('rapine', 'Rapine', 'Vole 15 % de la vie', { lifesteal: 0.15 }), t('relance', 'Relance', 'Chaque mort recharge (2 s)', { haste: 2 })],
  paladin: [t('aureole', 'Auréole', 'Régénère sa vie', { regen: 0.015 }), t('zele2', 'Zèle', '+15 % de dégâts', { damage: 0.15 }), t('rempart2', 'Rempart', '-12 % de dégâts subis', { armor: 0.12 })],
  druide: [t('mousse', 'Mousse', 'Régénère sa vie', { regen: 0.02 }), t('pollen', 'Pollen', 'Soigne aussi un 2e allié', { echo: 0.3 }), t('lune', 'Cycle lunaire', 'Compétence 15 % plus vite', { skillCooldown: -0.15 })],
  necro: [t('effroi', 'Effroi', 'Ses tirs ralentissent', { slow: 1.5 }), t('siphon', 'Siphon', 'Vole 15 % de la vie', { lifesteal: 0.15 }), t('ossuaire', 'Ossuaire', '+20 % de vie', { hp: 0.2 })],
  chasseur: [t('aguet', 'À l’affût', 'Exécute les blessés', { execute: 0.4 }), t('rebond', 'Rebond', 'Les traits rebondissent', { chain: 0.3 }), t('vif', 'Vif', 'Tire 10 % plus vite', { cooldown: -0.1 })],
  berserk: [t('ivresse', 'Ivresse', 'Plus blessé, plus fort', { enrage: 0.35 }), t('gorgee', 'Gorgée', 'Vole 12 % de la vie', { lifesteal: 0.12 }), t('masse', 'Masse', '+20 % de vie', { hp: 0.2 })],
  duelliste: [t('grace2', 'Élégance', 'Coups doubles (1 sur 5)', { crit: 0.2 }), t('garde2', 'En garde', '-15 % de dégâts subis', { armor: 0.15 }), t('estoc', 'Estoc', 'Exécute les blessés', { execute: 0.4 })],
};

// Passif de race, toujours actif.
export const RACIALS: Record<RaceId, { name: string; mods: Mods }> = {
  humain: { name: 'Ingéniosité', mods: { power: 0.15 } },
  orc: { name: 'Force brute', mods: { damage: 0.12 } },
  vulpe: { name: 'Vivacité', mods: { cooldown: -0.12 } },
  sylvain: { name: 'Harmonie', mods: { skillCooldown: -0.12, regen: 0.005 } },
  ted: { name: 'Cuir d’ours', mods: { armor: 0.12, hp: 0.1 } },
};
export const RACES = Object.keys(RACIALS) as RaceId[];
export type Slot = 'casque' | 'amulette' | 'torse' | 'gants' | 'ceinture' | 'bottes' | 'anneau' | 'arme';
export const SLOTS: Record<Slot, string> = {
  casque: 'Casque', amulette: 'Amulette', torse: 'Torse', gants: 'Gants',
  ceinture: 'Ceinture', bottes: 'Bottes', anneau: 'Anneau', arme: 'Arme',
};
export type Family = 'epee' | 'baton' | 'arbalete';
export interface Item {
  id: string; name: string; slot: Slot; tier: number; glyph: string; mods: Mods;
  family?: Family; forge?: number; cost?: number;
  cls?: ClassId; race?: RaceId;                        // réservé à une classe, ou à une race (bijoux)
  chapter?: number; power?: string;                    // légendaire et nom de son passif
}

// Une pièce légendaire par classe et par chapitre : le boss de la grande étape en livre une par victoire.
const legend = (chapter: number, hero: ClassId, id: string, name: string, slot: Slot, power: string, mods: Mods): Item => ({
  id, name, slot, tier: 4, glyph: slot === 'arme' ? familyOf(hero) : slot, mods, cls: hero, chapter, power,
  ...(slot === 'arme' ? { family: familyOf(hero) } : {}),
});
const jewel = (chapter: number, race: RaceId, id: string, name: string, slot: 'amulette' | 'anneau', power: string, mods: Mods): Item =>
  ({ id, name, slot, tier: 4, glyph: slot, mods, race, chapter, power });
const legends = (): Item[] => [
  jewel(0, 'humain', 'r_humain1', 'Chevalière du Roi', 'anneau', 'Génie humain', { power: 0.35, skillCooldown: -0.1 }),
  jewel(0, 'orc', 'r_orc1', 'Anneau de Guerre', 'anneau', 'Soif de guerre', { damage: 0.2, lifesteal: 0.12 }),
  jewel(0, 'vulpe', 'r_vulpe1', 'Bague du Renard', 'anneau', 'Neuf queues', { cooldown: -0.15, crit: 0.15 }),
  jewel(0, 'sylvain', 'r_sylvain1', 'Anneau des Racines', 'anneau', 'Sève ancienne', { regen: 0.015, heal: 0.2, damage: 0.12 }),
  jewel(0, 'ted', 'r_ted1', 'Sceau de l’Ours', 'anneau', 'Hibernation', { armor: 0.12, second: 0.35 }),
  jewel(1, 'humain', 'r_humain2', 'Collier de l’Empire', 'amulette', 'Second souffle', { surge: 0.12, power: 0.3 }),
  jewel(1, 'orc', 'r_orc2', 'Crocs du Chef', 'amulette', 'Fureur orque', { enrage: 0.5, damage: 0.2 }),
  jewel(1, 'vulpe', 'r_vulpe2', 'Grelot Argenté', 'amulette', 'Ruse', { haste: 2.5, cooldown: -0.1 }),
  jewel(1, 'sylvain', 'r_sylvain2', 'Feuille d’Éternité', 'amulette', 'Printemps', { skillCooldown: -0.25, surge: 0.1 }),
  jewel(1, 'ted', 'r_ted2', 'Griffe du Grand Ours', 'amulette', 'Peau épaisse', { hp: 0.3, thorns: 0.3 }),
  legend(0, 'gardien', 'l_gardien1', 'Plastron du Serment', 'torse', 'Bannière', { aura: 0.12, hp: 0.15 }),
  legend(0, 'pretresse', 'l_pretresse1', 'Larme de l’Aube', 'gants', 'Résurrection', { revive: 0.5, heal: 0.15 }),
  legend(0, 'mage', 'l_mage1', 'Diadème de l’Orage', 'casque', 'Éclairs en chaîne', { chain: 0.6, damage: 0.1 }),
  legend(0, 'rodeuse', 'l_rodeuse1', 'Gants du Vent', 'gants', 'Double carreau', { chain: 0.7, cooldown: -0.08 }),
  legend(0, 'barbare', 'l_barbare1', 'Ceinture du Colosse', 'ceinture', 'Rage montante', { enrage: 0.9, hp: 0.12 }),
  legend(0, 'voleuse', 'l_voleuse1', 'Bottes de la Nuit', 'bottes', 'Danse mortelle', { haste: 3, crit: 0.2 }),
  legend(1, 'gardien', 'l_gardien2', 'Heaume du Dernier Roi', 'casque', 'Cri salvateur', { surge: 0.2, thorns: 0.25 }),
  legend(1, 'pretresse', 'l_pretresse2', 'Sceptre des Âmes', 'arme', 'Lumière partagée', { echo: 0.6, surge: 0.15, heal: 0.35 }),
  legend(1, 'mage', 'l_mage2', 'Bâton de Morvath', 'arme', 'Hiver éternel', { slow: 3, splash: 0.5, damage: 0.35 }),
  legend(1, 'rodeuse', 'l_rodeuse2', 'Arbalète Fantôme', 'arme', 'Sentence', { execute: 1, chain: 0.5, damage: 0.3 }),
  legend(1, 'barbare', 'l_barbare2', 'Lame du Carnage', 'arme', 'Moisson', { lifesteal: 0.2, splash: 0.5, damage: 0.3 }),
  legend(1, 'voleuse', 'l_voleuse2', 'Voile du Spectre', 'torse', 'Seconde ombre', { second: 0.5, execute: 0.7 }),
];

// Chaque classe a son type d'arme ; le reste va à tout le monde.
export const FAMILIES: Record<Family, { label: string; users: ClassId[] }> = {
  epee:     { label: 'Épées', users: ['gardien', 'barbare', 'voleuse'] },
  baton:    { label: 'Bâtons', users: ['pretresse', 'mage'] },
  arbalete: { label: 'Arbalètes', users: ['rodeuse'] },
};
export const familyOf = (hero: HeroKind) => (Object.keys(FAMILIES) as Family[]).find(f => FAMILIES[f].users.includes(CLASS[hero]))!;

// Trois qualités par emplacement, une par niveau de forge.
const POWERS = [1, 2, 3.2];
const COSTS = [50, 150, 330];
const ARMOURY: Record<Exclude<Slot, 'arme' | 'amulette' | 'anneau'>, { names: string[]; mods: (k: number) => Mods }> = {
  casque:   { names: ['Coiffe de cuir', 'Heaume d’acier', 'Heaume runique'], mods: k => ({ hp: 0.05 * k }) },
  torse:    { names: ['Armure de cuir', 'Cotte de mailles', 'Harnois de plates'], mods: k => ({ hp: 0.15 * k }) },
  gants:    { names: ['Gants de cuir', 'Gantelets d’acier', 'Gantelets runiques'], mods: k => ({ damage: 0.04 * k, heal: 0.04 * k }) },
  ceinture: { names: ['Ceinturon', 'Ceinture cloutée', 'Ceinture runique'], mods: k => ({ hp: 0.03 * k, regen: 0.004 * k }) },
  bottes:   { names: ['Bottes de marche', 'Bottes ferrées', 'Bottes runiques'], mods: k => ({ armor: 0.025 * k }) },
};
// Les bijoux sont propres à chaque race et renforcent ce qu'elle fait de mieux.
const JEWELS: Record<'amulette' | 'anneau', { names: string[]; mods: Record<RaceId, (k: number) => Mods> }> = {
  amulette: {
    names: ['Pendentif', 'Collier', 'Talisman'],
    mods: {
      humain: k => ({ skillCooldown: -0.05 * k }), orc: k => ({ hp: 0.04 * k, lifesteal: 0.03 * k }),
      vulpe: k => ({ crit: 0.04 * k }), sylvain: k => ({ regen: 0.005 * k }), ted: k => ({ hp: 0.07 * k }),
    },
  },
  anneau: {
    names: ['Anneau', 'Chevalière', 'Sceau'],
    mods: {
      humain: k => ({ power: 0.06 * k }), orc: k => ({ damage: 0.04 * k }),
      vulpe: k => ({ cooldown: -0.03 * k }), sylvain: k => ({ heal: 0.05 * k, damage: 0.025 * k }), ted: k => ({ armor: 0.03 * k }),
    },
  },
};
const OF_RACE: Record<RaceId, string> = { humain: 'des Hommes', orc: 'des Orcs', vulpe: 'des Vulpes', sylvain: 'sylvestre', ted: 'des Teds' };
const WEAPON_NAMES: Record<Family, string[]> = {
  epee: ['Épée en fer', 'Épée en acier', 'Épée runique'],
  baton: ['Bâton de chêne', 'Bâton de cristal', 'Bâton runique'],
  arbalete: ['Arbalète de chasse', 'Arbalète renforcée', 'Arbalète runique'],
};

export const ITEMS: Item[] = [
  ...legends(),
  ...(Object.keys(FAMILIES) as Family[]).flatMap(family => [0.12, 0.25, 0.4].map((bonus, i): Item => ({
    id: `${family}${i + 1}`, name: WEAPON_NAMES[family][i], slot: 'arme', family, tier: i + 1, glyph: family,
    mods: family === 'baton' ? { damage: bonus, heal: bonus } : { damage: bonus }, forge: i + 1, cost: [60, 160, 340][i],
  }))),
  ...(Object.keys(JEWELS) as (keyof typeof JEWELS)[]).flatMap(slot => RACES.flatMap(race => POWERS.map((k, i): Item => ({
    id: `${slot}${i + 1}_${race}`, name: `${JEWELS[slot].names[i]} ${OF_RACE[race]}`, slot, tier: i + 1, glyph: slot, race,
    mods: JEWELS[slot].mods[race](k), forge: i + 1, cost: COSTS[i],
  })))),
  ...(Object.keys(ARMOURY) as (keyof typeof ARMOURY)[]).flatMap(slot => POWERS.map((k, i): Item => ({
    id: `${slot}${i + 1}`, name: ARMOURY[slot].names[i], slot, tier: i + 1, glyph: slot,
    mods: ARMOURY[slot].mods(k), forge: i + 1, cost: COSTS[i],
  }))),
  // Trouvés seulement en donjon.
  { id: 'croc', name: 'Croc de Vharn', slot: 'arme', family: 'epee', tier: 4, glyph: 'croc', mods: { damage: 0.3, hp: 0.1 } },
  { id: 'couronne', name: 'Couronne de Morvath', slot: 'casque', tier: 4, glyph: 'couronne', mods: { hp: 0.35, skillCooldown: -0.2 } },
];
export const item = (id: string) => ITEMS.find(i => i.id === id)!;
export const canWear = (hero: HeroKind, id: string) => {
  const { family, cls, race } = item(id);
  if (race) return race === RACE[hero];
  if (cls) return cls === CLASS[hero];
  return !family || FAMILIES[family].users.includes(CLASS[hero]);
};

// Chaque « + » renforce l'objet de 10 %. La forge fixe le maximum.
export const maxPlus = (s: Save) => [0, 4, 7, 10][s.forge];
export const enhanceCost = (o: Owned) => (o.plus + 1) * 12 * item(o.id).tier;
export const scaled = (mods: Mods, factor: number): Mods =>
  Object.fromEntries(Object.entries(mods).map(([k, v]) => [k, v * factor]));
export const itemMods = (id: string, plus: number) => scaled(item(id).mods, 1 + plus * 0.1);
export function enhance(s: Save, uid: number): boolean {
  const o = s.items.find(i => i.uid === uid);
  if (!o || o.plus >= maxPlus(s) || s.gold < enhanceCost(o)) return false;
  s.gold -= enhanceCost(o);
  o.plus++;
  track(s, 'enhance');
  return true;
}

// Résumé lisible d'un effet.
const pct = (v: number) => `${Math.round(Math.abs(v) * 1000) / 10} %`;
const LABELS: Record<keyof Mods, (v: number) => string> = {
  hp: v => `+${pct(v)} de vie`, damage: v => `+${pct(v)} de dégâts`, heal: v => `+${pct(v)} de soins`,
  cooldown: v => `attaque ${pct(v)} plus vite`, range: v => `+${+v.toFixed(1)} de portée`,
  power: v => `compétence +${pct(v)}`, skillCooldown: v => `recharge -${pct(v)}`,
  armor: v => `-${pct(v)} de dégâts subis`, thorns: v => `renvoie ${pct(v)} des coups`, regen: v => `régénère ${pct(v)} /s`,
  lifesteal: v => `vole ${pct(v)} en vie`, crit: v => `${pct(v)} de coups doubles`, splash: v => `${pct(v)} aux voisins`,
  execute: v => `+${pct(v)} sur les blessés`, echo: v => `${pct(v)} du soin à un 2e allié`,
  chain: v => `rebondit sur un 2e ennemi (${pct(v)})`, aura: v => `tout le groupe frappe ${pct(v)} plus fort`,
  surge: v => `sa compétence soigne le groupe (${pct(v)})`, revive: v => `relève le 1er allié tombé de chaque salle (${pct(v)} de vie)`,
  enrage: v => `jusqu’à +${pct(v)} de dégâts quand sa vie baisse`,
  slow: v => `ralentit ${+v.toFixed(1)} s`, second: v => `survit avec ${pct(v)} (1 fois par salle)`, haste: v => `-${+v.toFixed(1)} s de recharge par mort`,
};
export function describe(mods: Mods): string {
  const parts = (Object.entries(mods) as [keyof Mods, number][])
    .filter(([k]) => !(k === 'heal' && mods.damage === mods.heal)).map(([k, v]) => LABELS[k](v));
  if (mods.heal && mods.damage === mods.heal) parts[0] = `+${pct(mods.damage)} de dégâts et soins`;
  return parts.join(' · ');
}

// Les anciens objets prennent leur nouvel identifiant ; les armes, le type de leur porteur.
const RENAMED: Record<string, string> = { armure1: 'torse1', armure2: 'torse2', armure3: 'torse3', bague: 'anneau1', amulette: 'amulette2', talisman: 'ceinture3' };
function upgradeItem(o: Owned): Owned {
  const old = /^arme(\d)$/.exec(o.id);
  const id = old ? `${familyOf(o.by ?? 'gardien')}${old[1]}` : RENAMED[o.id] ?? o.id;
  const jewelry = /^(amulette|anneau)\d$/.test(id) ? `${id}_${RACE[o.by ?? 'gardien']}` : id;
  const next = { ...o, id: jewelry, plus: Math.max(0, Math.min(10, Math.floor(o.plus ?? 0))) };
  if (!ITEMS.some(i => i.id === jewelry)) return next;
  return next.by && !canWear(next.by, jewelry) ? { ...next, by: null } : next;
}

export const HERO_LEVELS = [0, 60, 160, 320, 520, 780, 1100, 1500];   // expérience requise par niveau
export const PLAYER_LEVELS = [0, 40, 180, 420];
export const FORGE_UPGRADES = [ { level: 2, player: 3, cost: 150 }, { level: 3, player: 4, cost: 350 } ];
export const UNLOCK = { forge: 2 };

export interface Owned { uid: number; id: string; by: HeroKind | null; plus: number }
export interface Save {
  v: 1;
  gold: number;
  xp: number;                                   // commune au joueur et à ses héros
  talents: Record<HeroKind, string[]>;
  passives: Record<HeroKind, string[]>;         // passives équipées
  active: Record<HeroKind, string>;             // compétence principale choisie
  ranks: Record<string, number>;                // niveau de chaque compétence (1 par défaut)
  commander: CommanderId;                       // le héros qui mène l'armée
  commanders: CommanderId[];                    // héros ralliés
  doctrine: Partial<Record<CommanderId, string>>; // passive choisie pour chacun
  stars: Record<string, number>;                // « chapitre-niveau » → 1 à 3 étoiles
  auto: boolean;
  idleAt: number;                               // début de l'or accumulé au repos (0 : pas encore)
  quests: { day: string; done: Record<string, number>; claimed: string[] };
  items: Owned[];
  forge: number;
  cleared: number[];                            // donjons terminés au moins une fois
  recruited: HeroKind[];
  picked: boolean;                              // le 4e combattant offert a été choisi
  party: HeroKind[];                            // ceux qui partent en expédition
}

const perHero = <T>(make: (h: HeroKind) => T) => Object.fromEntries(HEROES.map(h => [h, make(h)])) as Record<HeroKind, T>;

export const newSave = (): Save => ({
  v: 1, gold: 0, xp: 0, items: [], forge: 1, cleared: [],
  talents: perHero(() => []), passives: perHero(() => []), active: perHero(h => ACTIVES[h][0].id), ranks: {}, commander: 'aldara', commanders: ['aldara'], doctrine: {}, stars: {}, auto: false, idleAt: 0, quests: { day: '', done: {}, claimed: [] },
  recruited: ['gardien'], party: ['gardien'], picked: false,
});

// Ne garde que des talents connus, dont le précédent de la voie est appris.
const validTalents = (h: HeroKind, ids: string[] = []) =>
  TREES[h].flatMap(b => {
    const kept: string[] = [];
    for (let i = 0; i < b.nodes.length; i++) {
      const count = Math.min(maxRank(i), ids.filter(id => id === b.nodes[i].id).length);
      for (let n = 0; n < count; n++) kept.push(b.nodes[i].id);
      if (count < maxRank(i)) break;
    }
    return kept;
  });

// Relit une sauvegarde, même ancienne ou incomplète : rien de connu n'est perdu.
// L'armée grandit avec la campagne : seul au départ, la soigneuse au 2e niveau,
// un 3e combattant sur la 2e carte et un 4e, au choix, devant son boss.
export function partySize(s: Save): number {
  if (levelUnlocked(s, 1, BOSS_LEVEL)) return 4;
  if (s.cleared.includes(0)) return 3;
  return starsOf(s, 0, 0) ? 2 : 1;
}
export const freePick = (s: Save) => partySize(s) === 4 && !s.picked;
// Les compagnons de l'histoire rejoignent l'armée dès que leur place s'ouvre.
export function companions(s: Save): HeroKind[] {
  const size = partySize(s), joined: HeroKind[] = [];
  for (const [need, hero] of [[2, 'pretresse'], [3, 'mage']] as [number, HeroKind][]) {
    if (size < need || s.recruited.includes(hero)) continue;
    s.recruited.push(hero);
    if (s.party.length < size) s.party.push(hero);
    joined.push(hero);
  }
  return joined;
}

export function parseSave(text: string | null): Save {
  const fresh = newSave();
  if (!text) return fresh;
  try {
    const old = JSON.parse(text) as Partial<Save>;
    const recruited = [...new Set<HeroKind>(['gardien', ...(old.recruited ?? [])])].filter(h => HEROES.includes(h));
    const party = (old.party ?? []).filter(h => recruited.includes(h));
    // Un donjon déjà terminé avant les niveaux compte une étoile partout.
    const stars = { ...old.stars };
    for (const d of old.cleared ?? []) LEVELS.forEach((_, l) => (stars[`${d}-${l}`] ??= 1));
    const commanders = [...new Set<CommanderId>(['aldara', ...(old.commanders ?? [])])].filter(id => COMMANDERS.some(c => c.id === id));
    const save: Save = {
      ...fresh, ...old, v: 1, stars, commanders,
      commander: commanders.includes(old.commander!) ? old.commander! : 'aldara',
      quests: { ...fresh.quests, ...old.quests }, recruited, party: party.length ? party : fresh.party,
      talents: perHero(h => validTalents(h, old.talents?.[h])),
      passives: perHero(h => (old.passives?.[h] ?? []).filter(id => PASSIVES[h].some(p => p.id === id)).slice(0, PASSIVE_LEVELS.length)),
      active: perHero(h => ACTIVES[h].find(a => a.id === old.active?.[h])?.id ?? ACTIVES[h][0].id),
      items: (old.items ?? []).map(upgradeItem).filter(o => ITEMS.some(i => i.id === o.id)),
    };
    companions(save);
    save.party = save.party.slice(0, partySize(save));
    return save;
  } catch {
    return fresh;
  }
}

const levelFor = (table: number[], xp: number) => table.filter(need => xp >= need).length;
export const heroLevel = (s: Save) => levelFor(HERO_LEVELS, s.xp);
export const playerLevel = (s: Save) => levelFor(PLAYER_LEVELS, s.xp);
export const freePoints = (s: Save, hero: HeroKind) => (heroLevel(s) - 1) * POINTS_PER_LEVEL - s.talents[hero].length;
export const unlocked = (s: Save, dungeon: number) => dungeon === 0 || s.cleared.includes(dungeon - 1);

export const starsOf = (s: Save, chapter: number, level: number) => s.stars[`${chapter}-${level}`] ?? 0;
export const levelUnlocked = (s: Save, chapter: number, level: number) =>
  unlocked(s, chapter) && (level === 0 || starsOf(s, chapter, level - 1) > 0);
// Le niveau à jouer : le premier sans étoile du chapitre le plus avancé.
export function nextLevel(s: Save): { chapter: number; level: number } {
  for (let chapter = 0; chapter < DUNGEONS.length; chapter++) {
    for (let level = 0; level < LEVELS.length; level++) if (!starsOf(s, chapter, level)) return { chapter, level };
  }
  return { chapter: DUNGEONS.length - 1, level: BOSS_LEVEL };
}
// Le niveau qui suit celui qu'on vient de gagner (null après le tout dernier).
export function following(s: Save, chapter: number, level: number): { chapter: number; level: number } | null {
  const next = level < BOSS_LEVEL ? { chapter, level: level + 1 } : { chapter: chapter + 1, level: 0 };
  return next.chapter < DUNGEONS.length && levelUnlocked(s, next.chapter, next.level) ? next : null;
}
// Une étoile pour la victoire, une sans héros tombé, une pour la rapidité.
export const STAR_TIME = 15;                    // secondes de combat par salle
export const rate = (run: { downs: number; time: number; waves: unknown[] }) =>
  1 + (run.downs === 0 ? 1 : 0) + (run.time <= STAR_TIME * run.waves.length ? 1 : 0);

// Or au repos : il s'accumule quand le jeu est fermé, jusqu'à huit heures.
export const IDLE_CAP = 8;
export const idleRate = (s: Save) => {
  const won = Object.keys(s.stars).length;
  return won ? 10 + won * 6 : 0;                // or par heure
};
export const idleGold = (s: Save, now: number) =>
  s.idleAt ? Math.floor(Math.min(IDLE_CAP, Math.max(0, now - s.idleAt) / 3600000) * idleRate(s)) : 0;
export function collectIdle(s: Save, now: number): number {
  const gold = idleGold(s, now);
  if (gold > 0) { s.gold += gold; s.idleAt = now; }
  return gold;
}

// Quêtes du jour : elles repartent de zéro à chaque nouvelle journée.
export interface Quest { id: string; name: string; text: string; goal: number; gold: number; glyph: string; go: 'carte' | 'forge' | 'heros' }
export const QUESTS: Quest[] = [
  { id: 'win', name: 'Conquérants', text: 'Gagne 3 niveaux', goal: 3, gold: 150, glyph: 'epee', go: 'carte' },
  { id: 'rooms', name: 'Grand ménage', text: 'Nettoie 10 salles', goal: 10, gold: 120, glyph: 'butin', go: 'carte' },
  { id: 'craft', name: 'Forgeron', text: 'Fabrique un objet à la forge', goal: 1, gold: 80, glyph: 'anvil', go: 'forge' },
  { id: 'enhance', name: 'Artisan', text: 'Améliore deux fois un objet', goal: 2, gold: 100, glyph: 'niveau', go: 'heros' },
  { id: 'upskill', name: 'Entraînement', text: 'Monte une compétence', goal: 1, gold: 100, glyph: 'brute', go: 'heros' },
];
export function refreshQuests(s: Save, day: string) {
  if (s.quests.day !== day) s.quests = { day, done: {}, claimed: [] };
}
export const track = (s: Save, id: string, n = 1) => { s.quests.done[id] = (s.quests.done[id] ?? 0) + n; };
export const questDone = (s: Save, q: Quest) => Math.min(q.goal, s.quests.done[q.id] ?? 0);
export const canClaim = (s: Save, q: Quest) => questDone(s, q) >= q.goal && !s.quests.claimed.includes(q.id);
export function claimQuest(s: Save, id: string): number {
  const q = QUESTS.find(x => x.id === id);
  if (!q || !canClaim(s, q)) return 0;
  s.quests.claimed.push(id);
  s.gold += q.gold;
  return q.gold;
}

export function canLearn(s: Save, hero: HeroKind, id: string) {
  if (freePoints(s, hero) <= 0) return false;
  return TREES[hero].some(b => {
    const i = b.nodes.findIndex(n => n.id === id);
    // Il faut avoir terminé le talent au-dessus.
    return i >= 0 && rankOf(s, hero, id) < maxRank(i) && (i === 0 || rankOf(s, hero, b.nodes[i - 1].id) === maxRank(i - 1));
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
export function skillUnlocked(s: Save, hero: HeroKind, id: string) {
  const i = ACTIVES[hero].findIndex(a => a.id === id);
  if (i >= 0) return i === 0 || heroLevel(s) >= ALT_LEVEL;
  return passiveSlots(s) > 0 && PASSIVES[hero].some(p => p.id === id);
}
export function upgradeSkill(s: Save, hero: HeroKind, id: string): boolean {
  if (!skillUnlocked(s, hero, id) || skillLevel(s, id) >= MAX_SKILL || s.gold < skillCost(s, id)) return false;
  s.gold -= skillCost(s, id);
  s.ranks[id] = skillLevel(s, id) + 1;
  track(s, 'upskill');
  return true;
}
export const activeOf = (s: Save, hero: HeroKind) => ACTIVES[hero].find(a => a.id === s.active[hero])!;

const addItem = (s: Save, id: string) => s.items.push({ uid: s.items.reduce((m, i) => Math.max(m, i.uid), 0) + 1, id, by: null, plus: 0 });

export function craft(s: Save, id: string): boolean {
  const it = item(id);
  if (!it.cost || !it.forge || it.forge > s.forge || s.gold < it.cost || playerLevel(s) < UNLOCK.forge) return false;
  s.gold -= it.cost;
  addItem(s, id);
  track(s, 'craft');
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
  if (!s.recruited.includes(hero) && freePick(s)) return true;
  return !!r && !s.recruited.includes(hero) && s.gold >= r.gold && playerLevel(s) >= r.level;
}
export function recruit(s: Save, hero: HeroKind): boolean {
  if (!canRecruit(s, hero)) return false;
  // Le 4e combattant est offert et rejoint aussitôt l'armée.
  if (freePick(s)) {
    s.picked = true;
    if (s.party.length < PARTY_SIZE) s.party.push(hero);
  } else s.gold -= RECRUITS[hero]!.gold;
  s.recruited.push(hero);
  return true;
}
// Les héros qui commandent : on les rallie, on en choisit un, et sa doctrine.
export const COMMANDER_IDS = COMMANDERS.map(c => c.id);
export const canRally = (s: Save, id: CommanderId) => {
  const c = commander(id);
  return !s.commanders.includes(id) && s.gold >= c.gold && playerLevel(s) >= c.level;
};
export function rally(s: Save, id: CommanderId): boolean {
  if (!canRally(s, id)) return false;
  s.gold -= commander(id).gold;
  s.commanders.push(id);
  return true;
}
export function lead(s: Save, id: CommanderId) {
  if (s.commanders.includes(id)) s.commander = id;
}
export function chooseDoctrine(s: Save, id: CommanderId, passive: string) {
  if (heroLevel(s) >= CHOICE_LEVEL && commander(id).choices.some(c => c.id === passive)) s.doctrine[id] = passive;
}
export function armyMods(s: Save): ArmyMods {
  const c = commander(s.commander);
  const total: ArmyMods = { ...c.passive.mods };
  const chosen = c.choices.find(x => x.id === s.doctrine[c.id]);
  for (const [key, value] of Object.entries(chosen?.mods ?? {})) total[key as keyof ArmyMods] = (total[key as keyof ArmyMods] ?? 0) + value;
  return total;
}

// Ajoute ou retire un héros du groupe (entre 1 et 4 membres).
export function toggleParty(s: Save, hero: HeroKind) {
  if (s.party.includes(hero)) {
    if (s.party.length > 1) s.party = s.party.filter(h => h !== hero);
  } else if (s.recruited.includes(hero) && s.party.length < partySize(s)) s.party.push(hero);
}

export function modsFor(s: Save, hero: HeroKind): Required<Mods> {
  const total: Required<Mods> = { ...noPerks(), hp: 0, damage: 0, heal: 0, cooldown: 0, range: 0, power: 0, skillCooldown: 0 };
  const sources = [
    RACIALS[RACE[hero]].mods,
    ...TREES[hero].flatMap(b => b.nodes.map((n, i) => scaled(n.mods, rankOf(s, hero, n.id) / maxRank(i)))),
    ...PASSIVES[hero].filter(p => s.passives[hero].includes(p.id)).map(p => scaled(p.mods, passiveBoost(skillLevel(s, p.id)))),
    ...s.items.filter(o => o.by === hero).map(o => itemMods(o.id, o.plus)),
  ];
  for (const mods of sources) for (const [key, value] of Object.entries(mods)) total[key as keyof Mods] += value;
  return total;
}

// La force des héros pour une expédition : niveau (+8 % par niveau), talents, passives et équipement.
export function runFor(s: Save, dungeon: number, level = BOSS_LEVEL): Run {
  const run = baseRun(dungeon, s.party, level);
  const bonus = (heroLevel(s) - 1) * 0.08;
  for (const hero of HEROES) {
    const m = modsFor(s, hero), st = run.stats[hero], active = activeOf(s, hero);
    for (const [key, value] of Object.entries(armyMods(s))) m[key as keyof ArmyMods] += value;
    st.hp = Math.round(st.hp * (1 + bonus + m.hp));
    st.damage = Math.round(st.damage * (1 + bonus + m.damage));
    if (st.heal) st.heal = Math.round(st.heal * (1 + bonus + m.heal));
    st.cooldown = +(st.cooldown * (1 + m.cooldown)).toFixed(3);
    st.range += m.range;
    run.actives[hero] = active.id;
    run.power[hero] = {
      skill: +(active.power * (1 + m.power) * activeBoost(skillLevel(s, active.id))).toFixed(1),
      cooldown: +(active.cooldown * Math.max(0.4, 1 + m.skillCooldown)).toFixed(2),
    };
    for (const key of Object.keys(run.perks[hero]) as (keyof Perks)[]) run.perks[hero][key] = m[key];
    run.perks[hero].armor = Math.min(0.6, m.armor);
  }
  run.ultimate = { id: commander(s.commander).ult.id, power: 1 + (heroLevel(s) - 1) * 0.06 };
  return run;
}

// Les légendaires d'un chapitre, et le prochain à tomber : d'abord pour le groupe parti.
export const legendsOf = (chapter: number) => ITEMS.filter(i => i.chapter === chapter);
export const owns = (s: Save, id: string) => s.items.some(o => o.id === id);
function nextLegend(s: Save, chapter: number): Item | undefined {
  const missing = legendsOf(chapter).filter(i => !owns(s, i.id));
  return [...s.party, ...s.recruited, ...HEROES].map(h => missing.find(i => i.cls === CLASS[h]) ?? missing.find(i => i.race === RACE[h])).find(Boolean);
}

export interface Reward { joined: HeroKind[]; choice: boolean; forged: string | null; legend: string | null; gold: number; xp: number; item: string | null; heroLevel: number | null; playerLevel: number | null }

// Appliquée à la fin d'une expédition : les salles nettoyées rapportent, même en cas d'échec.
export function reward(s: Save, dungeon: number, rooms: number, won: boolean, level = BOSS_LEVEL, stars = 1, now = 0): Reward {
  const d = DUNGEONS[dungeon], worth = d.reward * LEVELS[level].scale;
  const gold = Math.round((rooms * 15 + (won ? 80 : 0)) * worth);
  const xp = Math.round((rooms * 20 + (won ? 60 : 0)) * worth);
  const before = { hero: heroLevel(s), player: playerLevel(s), size: partySize(s) };
  s.gold += gold;
  s.xp += xp;
  track(s, 'rooms', rooms);
  if (won) track(s, 'win');
  let found: string | null = null;
  if (won) {
    const key = `${dungeon}-${level}`;
    s.stars[key] = Math.max(s.stars[key] ?? 0, stars);
    s.idleAt ||= now;
  }
  if (won && level === BOSS_LEVEL && !s.cleared.includes(dungeon)) {
    s.cleared.push(dungeon);
    found = d.unique;
    addItem(s, found);
  }
  // Chaque victoire sur le boss livre un légendaire de classe encore manquant.
  const drop = won && level === BOSS_LEVEL ? nextLegend(s, dungeon) : undefined;
  if (drop) addItem(s, drop.id);
  // Collection complète : le boss renforce la pièce la moins avancée. De quoi le refaire encore et encore.
  const forged = won && level === BOSS_LEVEL && !drop
    ? s.items.filter(o => item(o.id).chapter === dungeon && o.plus < 10).sort((a, b) => a.plus - b.plus)[0]
    : undefined;
  if (forged) forged.plus++;
  const joined = companions(s);
  return {
    joined, choice: before.size < 4 && freePick(s),
    legend: drop?.id ?? null, forged: forged?.id ?? null, gold, xp, item: found,
    heroLevel: heroLevel(s) > before.hero ? heroLevel(s) : null,
    playerLevel: playerLevel(s) > before.player ? playerLevel(s) : null,
  };
}
