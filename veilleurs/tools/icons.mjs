// Extrait les icônes utiles de game-icons.net (CC BY 3.0) vers src/gicons.ts.
// Usage : node tools/icons.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { icons } = createRequire(import.meta.url)('@iconify-json/game-icons/icons.json');

const NAMES = {
  // équipement
  casque: 'visored-helm', torse: 'breastplate', gants: 'gauntlet', bottes: 'leather-boot', ceinture: 'belt-armor',
  amulette: 'gem-pendant', anneau: 'diamond-ring', epee: 'broadsword', baton: 'wizard-staff', arbalete: 'crossbow',
  croc: 'relic-blade', couronne: 'crown',
  // compétences principales
  provocation: 'shouting', bouclier: 'healing-shield', lumiere: 'holy-symbol', renaissance: 'angel-wings',
  pluie: 'meteor-impact', nova: 'frozen-orb', percant: 'supersonic-arrow', paralysie: 'lightning-storm',
  tourbillon: 'whirlwind', cri: 'megaphone', ombre: 'backstab', lames: 'spinning-blades',
  jugement: 'thor-hammer', egide: 'healing-shield', germes: 'sprout', ronces: 'thorny-vine', drain: 'haunting', faux: 'scythe',
  volee: 'arrow-cluster', machoires: 'wolf-trap', seisme: 'earth-crack', hurlement: 'wolf-howl', estocade: 'sword-spade', eventail: 'daggers',
  // seconds personnages de chaque classe
  onction: 'holy-water', carillon: 'ringing-bell', apotheose: 'angel-outfit', marteau: 'warhammer', onde: 'wind-slap', sentence: 'gavel',
  heaume: 'visored-helm', dime: 'drop', etendard: 'flying-flag', aureole: 'sunbeams', zele2: 'hourglass', rempart2: 'shield',
  seve: 'oak-leaf', racines: 'tree-roots', grandarbre: 'oak', dard: 'thorn-helix', essaim: 'bee', venin: 'poison-bottle',
  printemps: 'flowers', ete: 'sun', renouveau: 'regeneration', mousse: 'leaf-swirl', pollen: 'sparkles', lune: 'moon',
  moisson: 'scythe', glas: 'ringing-bell', legion: 'skull-crack', miasme: 'poison-gas', contagion: 'virus', putride: 'fireball',
  os: 'ribcage', sangnoir: 'drop', phylactere: 'death-juice', effroi: 'terror', siphon: 'vortex', ossuaire: 'death-skull',
  nerf: 'bowman', salve: 'arrow-flights', frenesie: 'fast-arrow', pointe: 'barbed-arrow', flair: 'paw-print', curee: 'wolf-head',
  peaux: 'fur-shirt', filet: 'fishing-net', meute: 'wolf-howl', aguet: 'eye-target', rebond: 'boomerang', vif: 'sprint',
  granit: 'stone-block', ecorce: 'stone-wall', montagne: 'peaks', colere: 'enrage', transe: 'screaming', massacre: 'battle-axe',
  echo2: 'echo-ripples', replique: 'earth-spit', cataclysme: 'volcano', ivresse: 'beer-stein', gorgee: 'drink-me', masse: 'muscle-up',
  tierce: 'fencer', riposte2: 'sword-clash', botte: 'sword-wound', allonge: 'spinning-sword', feinte: 'domino-mask', bravoure: 'winged-emblem',
  souplesse: 'body-balance', saignee: 'bleeding-wound', dernier: 'broken-heart', grace2: 'rose', garde2: 'sword-break', estoc: 'sword-spade',
  jugement_royal: 'flying-flag', waaagh: 'shouting', mirage: 'magic-swirl', foret: 'oak', rugissement: 'bear-head',
  // passives
  garde: 'shield', pointes: 'spiked-armor', vigueur: 'heart-plus', halo: 'sparkles', partage: 'echo-ripples', sagesse: 'hourglass',
  etincelle: 'magic-swirl', givre: 'snowflake-1', barriere: 'magic-shield', chasse: 'eye-target', leste: 'sprint', adresse: 'bullseye',
  vampire: 'vampire-dracula', cuirasse: 'scar-wound', brute: 'muscle-up', sournois: 'hooded-figure', rapine: 'cash', relance: 'cycle',
  // gardien
  rempart: 'muscle-up', acier: 'armor-upgrade', indomptable: 'regeneration', riposte: 'sword-wound', epines: 'shield-reflect', balayage: 'wind-slap',
  defi: 'megaphone', zele: 'hourglass', legende: 'trophy',
  // prêtresse
  grace: 'prayer', echo: 'echo-ripples', sainte: 'angel-wings', aube: 'sunbeams', ferveur: 'hourglass', miracle: 'sparkles',
  robe: 'robe', priere: 'heart-plus', martyre: 'regeneration',
  // mage
  brasier: 'fire-zone', embrasement: 'fireball', fournaise: 'meteor-impact', froid: 'snowflake-1', cristal: 'crystal-growth', hiver: 'ice-spell-cast',
  meteores: 'magic-swirl', celerite: 'hourglass', archimage: 'crystal-wand',
  // rôdeuse
  oeil: 'eye-target', faille: 'bullseye', empennage: 'death-skull', cadence: 'fast-arrow', ricochet: 'boomerang', deluge: 'arrow-cluster',
  cape: 'cape', piege: 'wolf-trap', traqueuse: 'archery-target',
  // barbare
  rage: 'axe-swing', fendoir: 'bloody-sword', carnage: 'death-skull', cuir: 'leather-armor', sangsue: 'drop', increvable: 'regeneration',
  souffle: 'wind-slap', elan: 'sprint', tempete: 'tornado',
  // voleuse
  poison: 'poison-bottle', entaille: 'broad-dagger', assassin: 'backstab', vivacite: 'run', esquive: 'dodging', spectre: 'ghost',
  traque: 'shadow-grasp', voile: 'invisible', nuit: 'night-sleep',
  // menus
  village: 'village', taverne: 'beer-stein', coffre: 'locked-chest', butin: 'open-chest', etoile: 'round-star', auto: 'cycle',
  quetes: 'scroll-unfurled', piece: 'two-coins', niveau: 'upgrade',
  // divers
  lock: 'padlock', up: 'upgrade', anvil: 'anvil',
};

const missing = Object.values(NAMES).filter(n => !icons[n]);
if (missing.length) throw new Error(`Icônes introuvables : ${missing.join(', ')}`);
const lines = Object.entries(NAMES).map(([key, name]) => `  ${key}: ${JSON.stringify(icons[name].body)},`);
writeFileSync(new URL('../src/gicons.ts', import.meta.url),
  `// Généré par tools/icons.mjs. Icônes de game-icons.net (Lorc, Delapouite et contributeurs), CC BY 3.0.\nexport const GLYPHS: Record<string, string> = {\n${lines.join('\n')}\n};\n`);
console.log(lines.length, 'icônes');
