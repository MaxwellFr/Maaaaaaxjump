// La carte d'un chapitre : cinq niveaux, un coffre, et les menus en bas.
import { BOSS_LEVEL, DUNGEONS, LEVELS } from './config.ts';
import { RARITY, svg } from './icons.ts';
import * as P from './progress.ts';

export interface MapActions {
  start(chapter: number, level: number): void;
  go(where: 'heros' | 'forge' | 'taverne' | 'village'): void;
  changed(): void;
}

// Places des six hexagones (cinq niveaux puis le coffre), en zigzag.
const SPOTS = [[80, 92], [190, 40], [190, 148], [300, 92], [410, 40], [410, 148]];
const HEX = '-52,0 -26,-46 26,-46 52,0 26,46 -26,46';

const tree = (x: number, y: number, fill: string) => `<path d="M${x} ${y - 11}l7 11h-4l6 9h-18l6-9h-4z" fill="${fill}"/>`;
const hut = (x: number, y: number) => `<path d="M${x - 9} ${y}l9-10 9 10z" fill="#d18a2c"/><rect x="${x - 6}" y="${y}" width="12" height="8" fill="#6b4320"/>`;
const peak = (x: number, y: number) => `<path d="M${x - 17} ${y}l17-23 17 23z" fill="#7b74a8"/><path d="M${x - 6} ${y - 15}l6-8 6 8z" fill="#cfcbe8"/>`;
const tomb = (x: number, y: number) => `<path d="M${x - 7} ${y}v-11a7 7 0 0 1 14 0v11z" fill="#9aa0b4"/><path d="M${x} ${y - 14}v9m-3-6h6" stroke="#4a4f66" stroke-width="2"/>`;

// Un petit paysage propre à chaque chapitre et niveau.
function scenery(chapter: number, level: number): string {
  const crypt = chapter === 1;
  const ground = crypt ? '#3f6b66' : level === BOSS_LEVEL ? '#8a5a3c' : '#4f9a3f';
  const leaf = crypt ? '#1f4a47' : '#256b4a';
  const marks = [
    peak(-10, -20) + peak(16, -18) + tree(-30, 8, leaf) + tree(30, 14, leaf),
    tree(-28, -8, leaf) + tree(24, -16, leaf) + tree(34, 8, leaf) + hut(-4, -16),
    `<path d="M4 46L40 -4 52 0 26 46z" fill="#2f7fc4"/>` + tree(-32, -2, leaf) + tree(-14, -26, leaf),
    hut(-24, -6) + hut(24, -6) + hut(0, -26) + tree(-34, 16, leaf) + tree(34, 16, leaf),
    peak(-18, -16) + peak(0, -22) + peak(18, -16) + `<circle cx="0" cy="8" r="13" fill="#2a1420"/><circle cx="0" cy="10" r="7" fill="#ff6a2c"/>`,
  ][level];
  const extra = crypt ? tomb(-30, 22) + tomb(30, 24) : hut(-14, 24) + hut(16, 26);
  return `<polygon points="${HEX}" fill="${ground}"/>${marks}${level === BOSS_LEVEL ? '' : extra}`;
}

const star = (x: number, on: boolean) =>
  `<svg x="${x}" y="28" width="17" height="17" viewBox="0 0 512 512" color="${on ? '#ffd23f' : '#55506e'}" fill="currentColor" stroke="#14111f" stroke-width="36" paint-order="stroke">${svg('etoile').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>`;

let shown: number | null = null;      // chapitre affiché
let chosen: number | null = null;     // niveau sélectionné
export const resetMap = () => { shown = chosen = null; };

export function showMap(save: P.Save, actions: MapActions, now = Date.now()) {
  const next = P.nextLevel(save);
  const chapter = shown ?? next.chapter;
  const current = chosen ?? (chapter === next.chapter ? next.level : 0);
  const open = P.levelUnlocked(save, chapter, current);
  const d = DUNGEONS[chapter];

  const hexes = LEVELS.map((_, level) => {
    const [x, y] = SPOTS[level], can = P.levelUnlocked(save, chapter, level), stars = P.starsOf(save, chapter, level);
    return `<g class="hexa ${can ? '' : 'closed'} ${level === current ? 'on' : ''}" transform="translate(${x} ${y})" data-level="${level}" role="button" aria-label="Niveau ${level + 1}">
      <polygon class="rim" points="${HEX}" transform="translate(0 5)"/><g class="land">${scenery(chapter, level)}</g><polygon class="edge" points="${HEX}"/>
      <path class="pin" d="M0 14c-6-8-12-12-12-20a12 12 0 0 1 24 0c0 8-6 12-12 20z"/><text y="-2">${level + 1}</text>
      ${can ? [0, 1, 2].map(i => star(-27 + i * 18, i < stars)).join('') : ''}</g>`;
  }).join('');
  const [cx, cy] = SPOTS[LEVELS.length], loot = P.item(d.unique), won = save.cleared.includes(chapter);
  const chest = `<g class="hexa chest ${won ? '' : 'closed'}" transform="translate(${cx} ${cy})">
    <polygon class="rim" points="${HEX}" transform="translate(0 5)"/><polygon points="${HEX}" fill="${won ? RARITY[3] : '#77738c'}"/><polygon class="edge" points="${HEX}"/>
    <svg x="-27" y="-30" width="54" height="54" viewBox="0 0 512 512" fill="currentColor" color="#fff7e0">${svg(won ? 'butin' : 'coffre').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>
    <text class="caption" y="36">${won ? 'obtenu' : 'trésor'}</text></g>`;

  const gold = P.idleGold(save, now);
  const nav = (id: string, glyph: string, label: string, locked: boolean, news: boolean) =>
    `<button class="nav" data-go="${id}" ${locked ? 'disabled' : ''}>${svg(glyph)}<span>${label}</span>${news ? '<u></u>' : ''}</button>`;
  const level = P.playerLevel(save);

  const screen = document.getElementById('screen')!;
  screen.hidden = false;
  screen.dataset.title = 'carte';
  screen.innerHTML = `<div class="map">
    <div class="purse">Niveau ${level}${P.PLAYER_LEVELS[level] ? ` · ${save.xp}/${P.PLAYER_LEVELS[level]} XP` : ''} · ${save.gold} or</div>
    <header><button data-chapter="${chapter - 1}" ${chapter ? '' : 'disabled'} aria-label="Chapitre précédent">‹</button>
      <h2>${chapter + 1}. ${d.name}</h2>
      <button data-chapter="${chapter + 1}" ${chapter + 1 < DUNGEONS.length && P.unlocked(save, chapter + 1) ? '' : 'disabled'} aria-label="Chapitre suivant">›</button></header>
    <svg class="board" viewBox="20 -14 450 222">${hexes}${chest}</svg>
    <p class="loot-line">Trésor du chapitre : ${loot.name}</p>
    <footer>
      ${nav('heros', 'casque', 'Héros', false, false)}
      ${nav('forge', 'anvil', 'Forge', level < P.UNLOCK.forge, false)}
      ${nav('taverne', 'taverne', 'Taverne', false, P.HEROES.some(h => P.canRecruit(save, h)))}
      ${nav('village', 'village', 'Village', false, false)}
      <button class="nav" data-idle="1" ${gold ? '' : 'disabled'}>${svg('coffre')}<span>${gold ? `+${gold} or` : 'Repos'}</span>${gold ? '<u></u>' : ''}</button>
      <button class="fight" data-fight="1" ${open ? '' : 'disabled'}>${svg('epee')}<span>Combattre<small>Chapitre ${chapter + 1} · Niveau ${current + 1}</small></span></button>
    </footer></div>`;

  screen.onclick = e => {
    const el = (e.target as Element).closest<HTMLElement | SVGElement>('button, .hexa');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const { dataset } = el;
    if (dataset.level !== undefined) chosen = Number(dataset.level);
    if (dataset.chapter !== undefined) { shown = Number(dataset.chapter); chosen = null; }
    if (dataset.go) return actions.go(dataset.go as Parameters<MapActions['go']>[0]);
    if (dataset.fight) return actions.start(chapter, current);
    if (dataset.idle) { P.collectIdle(save, Date.now()); actions.changed(); }
    showMap(save, actions);
  };
}
