import type { HeroKind } from './config.ts';

// Icônes originales des compétences.
const svg = (body: string) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${body}</svg>`;

export const ICONS: Record<HeroKind, { color: string; art: string }> = {
  gardien: { color: '#2f6fc4', 
    art: svg('<path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z"/><path d="M11 7h2v7h-2zm0 8.500h2v2h-2z" fill="#0d1020"/>') },
  pretresse: { color: '#c79a1e', 
    art: svg('<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/><path d="m5 4 3 3-1 1-3-3zm14 0 1 1-3 3-1-1zM4 19l3-3 1 1-3 3zm12-2 1-1 3 3-1 1z"/>') },
  mage: { color: '#c4461f', 
    art: svg('<path d="M13 8c3 3 6 5 6 9a5.500 5.500 0 0 1-11 0c0-2 1-3 2-4 0 2 1 2.500 2 2.500-1-3 0-5 1-7.500z"/><path d="M3 2l6 7-1.500 1.500L2 5zm7-1 4 6-2 1-3-6zM2 10l5 3-1 2-4-3z"/>') },
  barbare: { color: '#8f3b2a', 
    art: svg('<path d="M11 2h2v20h-2z"/><path d="M11 4C5 3 2 7 3 12c2-3 5-3 8-2zm2 0c6-1 9 3 8 8-2-3-5-3-8-2z"/>') },
  voleuse: { color: '#6a3f91', 
    art: svg('<path d="M3 3l6 2 9 9-4 4-9-9zM15 19l4-4 2 2-1 1 2 3-1 1-3-2-1 1zM21 3l-6 2-2 2 4 4 2-2z"/>') },
  rodeuse: { color: '#2f8a4a', 
    art: svg('<path d="M21 3l-2 8-2.200-2.200L6 19.600V22H3v-3h2.400L16.200 7.200 14 5z"/><path d="M4 15l2 1-2 2-2-1zm3-3 2 1-2 2-2-1z"/>') },
};

// Icône de chaque compétence principale.
export const ART: Record<string, string> = {
  provocation: ICONS.gardien.art,
  bouclier: svg('<path d="M12 2 4 5v6c0 5 3.4 9 8 11 4.6-2 8-6 8-11V5z"/><path d="M8 11.500l3 3 5-6" fill="none" stroke="#0d1020" stroke-width="2.400"/>'),
  lumiere: ICONS.pretresse.art,
  renaissance: svg('<path d="M12 2c2.500 0 4 1.600 4 3.700 0 1.800-1.300 3.300-2.500 4.300H18v3h-4.500v9h-3v-9H6v-3h4.500C9.300 9 8 7.500 8 5.700 8 3.600 9.500 2 12 2zm0 2.400c-1 0-1.600.6-1.600 1.500S11 7.700 12 8.500c1-.8 1.600-1.700 1.600-2.600S13 4.400 12 4.400z"/>'),
  pluie: ICONS.mage.art,
  nova: svg('<path d="M11 2h2v5l3-2 1 1.600-3.200 2.300 3.400-2 4.300 2.500-1 1.700-3.100-1.800.2 3.600-1.900.2-.4-3.900L13 10.800v2.400l2.300 1.600.4-3.900 1.900.2-.2 3.600 3.100-1.800 1 1.700-4.300 2.500-3.400-2 3.200 2.300-1 1.600-3-2v5h-2v-5l-3 2-1-1.600 3.200-2.300-3.400 2-4.300-2.500 1-1.700 3.100 1.800-.2-3.600 1.900-.2.400 3.900L11 13.200v-2.400L8.700 9.200l-.4 3.900-1.900-.2.200-3.600-3.100 1.800-1-1.700 4.300-2.500 3.400 2L7 6.600 8 5l3 2z"/>'),
  percant: ICONS.rodeuse.art,
  paralysie: svg('<path d="M13 2 5 13h5l-2 9 11-13h-6l3-7z"/>'),
  tourbillon: ICONS.barbare.art,
  cri: svg('<path d="M3 9h4l7-5v16l-7-5H3z"/><path d="M16 8c2 2 2 6 0 8m2.500-11c3.500 3.500 3.500 10.500 0 14" fill="none" stroke="currentColor" stroke-width="2"/>'),
  ombre: ICONS.voleuse.art,
  lames: svg('<path d="M4 3l3 1 8 10-2 2L5 7zm8-1 2 1 3 11-3 1-3-9zm8 3-1 3-7 9-2-2 7-8zM4 18l3-3 2 2-3 3zm11 0 2-2 3 3-2 2z"/>'),
};
