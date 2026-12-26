import type { HeroKind } from './config.ts';

// Icônes originales des compétences.
const svg = (body: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;

export const ICONS: Record<HeroKind, { color: string; art: string; help: string }> = {
  gardien: { color: '#2f6fc4', help: 'les ennemis attaquent le gardien',
    art: svg('<path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z"/><path d="M11 7h2v7h-2zm0 8.500h2v2h-2z" fill="#0d1020"/>') },
  pretresse: { color: '#c79a1e', help: 'soigne tout le groupe',
    art: svg('<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/><path d="m5 4 3 3-1 1-3-3zm14 0 1 1-3 3-1-1zM4 19l3-3 1 1-3 3zm12-2 1-1 3 3-1 1z"/>') },
  mage: { color: '#c4461f', help: 'fait pleuvoir le feu sur tous les ennemis',
    art: svg('<path d="M13 8c3 3 6 5 6 9a5.500 5.500 0 0 1-11 0c0-2 1-3 2-4 0 2 1 2.500 2 2.500-1-3 0-5 1-7.500z"/><path d="M3 2l6 7-1.500 1.500L2 5zm7-1 4 6-2 1-3-6zM2 10l5 3-1 2-4-3z"/>') },
  barbare: { color: '#8f3b2a', help: 'frappe tous les ennemis proches',
    art: svg('<path d="M11 2h2v20h-2z"/><path d="M11 4C5 3 2 7 3 12c2-3 5-3 8-2zm2 0c6-1 9 3 8 8-2-3-5-3-8-2z"/>') },
  voleuse: { color: '#6a3f91', help: 'bondit sur une cible et la frappe fort',
    art: svg('<path d="M3 3l6 2 9 9-4 4-9-9zM15 19l4-4 2 2-1 1 2 3-1 1-3-2-1 1zM21 3l-6 2-2 2 4 4 2-2z"/>') },
  rodeuse: { color: '#2f8a4a', help: 'une flèche puissante sur une cible',
    art: svg('<path d="M21 3l-2 8-2.200-2.200L6 19.600V22H3v-3h2.400L16.200 7.200 14 5z"/><path d="M4 15l2 1-2 2-2-1zm3-3 2 1-2 2-2-1z"/>') },
};
