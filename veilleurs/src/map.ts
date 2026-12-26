// La carte d'un chapitre : cinq niveaux, un coffre, et les menus en bas.
import { BOSS_LEVEL, DUNGEONS, LEVELS } from './config.ts';
import { RARITY, svg, tile } from './icons.ts';
import type { World } from './world.ts';
import * as P from './progress.ts';

export interface MapActions {
  start(chapter: number, level: number): void;
  go(where: 'heros' | 'chef' | 'forge' | 'taverne' | 'village' | 'quetes'): void;
  legends(chapter: number): void;
  changed(): void;
}

let shown: number | null = null;      // chapitre affiché
let chosen: number | null = null;     // niveau sélectionné
export const resetMap = () => { shown = chosen = null; };

let world: World | undefined;
export const useWorld = (w: World) => (world = w);

const stars = (n: number) => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">${svg('etoile')}</i>`).join('');

// Replace les étiquettes sous leurs îles (la scène change avec la taille de l'écran).
export function placeTags() {
  if (!world) return;
  document.querySelectorAll<HTMLElement>('.tag').forEach(el => {
    const p = world!.anchor(Number(el.dataset.spot));
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
  });
}

export function showMap(save: P.Save, actions: MapActions, now = Date.now()) {
  const next = P.nextLevel(save);
  const chapter = shown ?? next.chapter;
  const current = chosen ?? (chapter === next.chapter ? next.level : 0);
  const open = P.levelUnlocked(save, chapter, current);
  const d = DUNGEONS[chapter], won = save.cleared.includes(chapter);
  const pool = P.legendsOf(chapter), found = pool.filter(i => P.owns(save, i.id)).length;
  world?.build({ chapter, current, chest: won, party: save.party, unlocked: LEVELS.map((_, l) => P.levelUnlocked(save, chapter, l)) });

  const tags = LEVELS.map((_, level) => {
    const can = P.levelUnlocked(save, chapter, level);
    return `<button class="tag ${level === current ? 'on' : ''}" data-spot="${level}" data-level="${level}" ${can ? '' : 'disabled'} aria-label="Niveau ${level + 1}">
      <b>${can ? level + 1 : svg('lock')}</b>${can ? `<span>${stars(P.starsOf(save, chapter, level))}</span>` : ''}</button>`;
  }).join('') + `<button class="tag chest" data-spot="${LEVELS.length}" data-loot="1">${tile('couronne', RARITY[3])}<small>Légendaires ${found}/${pool.length}</small></button>`;

  const gold = P.idleGold(save, now);
  const nav = (id: string, glyph: string, label: string, locked: boolean, news: boolean) =>
    `<button class="nav" data-go="${id}" ${locked ? 'disabled' : ''}>${svg(glyph)}<span>${label}</span>${news ? '<u></u>' : ''}</button>`;
  const level = P.playerLevel(save);

  const screen = document.getElementById('screen')!;
  screen.hidden = false;
  screen.classList.remove('burst', 'defeat');
  screen.dataset.title = 'carte';
  screen.innerHTML = `<div class="map">${tags}
    <div class="chips"><span>${svg('niveau')}Niv. ${level}${P.PLAYER_LEVELS[level] ? `<small>${save.xp}/${P.PLAYER_LEVELS[level]}</small>` : ''}</span><span class="coin">${svg('piece')}${save.gold}</span></div>
    <header><button data-chapter="${chapter - 1}" ${chapter ? '' : 'disabled'} aria-label="Chapitre précédent">‹</button>
      <h2>${chapter + 1}. ${d.name}</h2>
      <button data-chapter="${chapter + 1}" ${chapter + 1 < DUNGEONS.length && P.unlocked(save, chapter + 1) ? '' : 'disabled'} aria-label="Chapitre suivant">›</button></header>
    <footer>
      ${nav('chef', 'couronne', 'Héros', false, P.COMMANDER_IDS.some(id => P.canRally(save, id)))}
      ${nav('heros', 'casque', 'Armée', false, false)}
      ${nav('forge', 'anvil', 'Forge', level < P.UNLOCK.forge, false)}
      ${nav('taverne', 'taverne', 'Taverne', false, P.HEROES.some(h => P.canRecruit(save, h)))}
      ${nav('village', 'village', 'Village', false, false)}
      ${nav('quetes', 'quetes', 'Quêtes', false, P.QUESTS.some(q => P.canClaim(save, q)))}
      <button class="nav" data-idle="1" ${gold ? '' : 'disabled'}>${svg('coffre')}<span>${gold ? `+${gold} or` : 'Repos'}</span>${gold ? '<u></u>' : ''}</button>
      <button class="fight" data-fight="1" ${open ? '' : 'disabled'}>${svg('epee')}<span>Combattre<small>Niveau ${chapter + 1}-${current + 1}</small></span></button>
    </footer></div>`;
  placeTags();

  screen.onclick = e => {
    const el = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!el || el.disabled) return;
    const { dataset } = el;
    if (dataset.level !== undefined) chosen = Number(dataset.level);
    if (dataset.chapter !== undefined) { shown = Number(dataset.chapter); chosen = null; }
    if (dataset.loot) return actions.legends(chapter);
    if (dataset.go) return actions.go(dataset.go as Parameters<MapActions['go']>[0]);
    if (dataset.fight) return actions.start(chapter, current);
    if (dataset.idle) { P.collectIdle(save, Date.now()); actions.changed(); }
    showMap(save, actions);
  };
}
