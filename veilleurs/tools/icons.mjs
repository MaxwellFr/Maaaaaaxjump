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
