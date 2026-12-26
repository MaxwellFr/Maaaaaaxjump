import type { HeroKind } from './config.ts';
import { GLYPHS } from './gicons.ts';

export const svg = (key: string) => `<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true">${GLYPHS[key]}</svg>`;

// Couleur de chaque héros (portraits, compétences).
export const ICONS: Record<HeroKind, { color: string }> = {
  gardien: { color: '#2f6fc4' }, pretresse: { color: '#c79a1e' }, mage: { color: '#c4461f' },
  rodeuse: { color: '#2f8a4a' }, barbare: { color: '#8f3b2a' }, voleuse: { color: '#6a3f91' },
  paladin: { color: '#b08a2a' }, druide: { color: '#4f8f3a' }, necro: { color: '#1f7f78' },
  chasseur: { color: '#a85a22' }, berserk: { color: '#5d3f9a' }, duelliste: { color: '#a82f48' },
};
// Couleur selon la rareté : commun, rare, épique, légendaire.
export const RARITY = ['#4f9a4a', '#3a7bd5', '#8e4fc7', '#d9831c'];
export const RARITY_NAMES = ['Commun', 'Rare', 'Épique', 'Légende'];

// Une case d'icône, façon objet de jeu de rôle.
export function tile(key: string, color: string, badge = '', attrs = '', cls = '', ribbon = '') {
  const tag = attrs ? 'button' : 'span';
  return `<${tag} class="tile ${cls}" style="--c:${color}" ${attrs}>${svg(key)}${badge ? `<em>${badge}</em>` : ''}${ribbon ? `<u>${ribbon}</u>` : ''}</${tag}>`;
}
