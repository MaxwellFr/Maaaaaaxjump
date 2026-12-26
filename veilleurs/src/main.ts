import * as THREE from 'three';
import { ACTIVES, TRAVEL } from './config.ts';
import type { HeroKind } from './config.ts';
import { VERSION, chooseBoon, createState, order, step, useSkill } from './sim.ts';
import { autoplay } from './auto.ts';
import { boonById } from './boons.ts';
import { placeTags, resetMap, showMap, useWorld } from './map.ts';
import { createWorld } from './world.ts';
import type { World } from './world.ts';
import lilita from './assets/lilita.woff2?inline';
import type { MapActions } from './map.ts';
import type { State, Unit } from './sim.ts';
import { createView } from './render.ts';
import { createGfx } from './gfx.ts';
import { commander } from './commanders.ts';
import { CHARGE, useUltimate } from './sim.ts';
import type { Gfx } from './gfx.ts';
import { DUNGEONS, isBoss, STATS } from './config.ts';
import { createVillage } from './village.ts';
import type { Building } from './village.ts';
import { loadModels } from './models.ts';
import { ICONS, svg, tile } from './icons.ts';
import * as P from './progress.ts';
import * as ui from './ui.ts';
import { createPreview } from './preview.ts';

declare global {
  interface Window {
    claude?: { hot?: { data?: unknown; snapshot?: (f: () => unknown) => void; ready?: (f: (d: unknown) => void) => void } };
  }
}

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const stage = $('stage');
let view: ReturnType<typeof createView>;
let village: ReturnType<typeof createVillage>;
let gfx: Gfx;
let preview: ReturnType<typeof createPreview>;
let world: World;
const line = $<SVGLineElement>('line');
const bars = new Map<number, HTMLElement>();

// --- Sauvegarde : dans le navigateur de cet appareil.
const KEY = 'cendreval.save';
function readStore(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
let save = P.parseSave(readStore());
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* stockage indisponible */ }
}

// village : accueil ; screen : une fenêtre par-dessus ; play / pause : en expédition.
let mode: 'loading' | 'village' | 'screen' | 'play' | 'pause' = 'loading';
let state: State = createState();
let selected: number | null = null;
let drag: { id: number; pointer: number; x: number; y: number } | null = null;

// Le jeu est toujours à l'horizontale : sur un écran tenu debout, on le fait pivoter.
let rotated = false;
function layout() {
  rotated = innerHeight > innerWidth;
  const app = $('app');
  app.classList.toggle('rotated', rotated);
  app.style.width = `${rotated ? innerHeight : innerWidth}px`;
  app.style.height = `${rotated ? innerWidth : innerHeight}px`;
  app.style.transform = rotated ? `translateX(${innerWidth}px) rotate(90deg)` : '';
  $('screen').style.zoom = `${Math.min(1, (rotated ? innerWidth : innerHeight) / 300)}`;
  view?.resize();
  village?.resize();
  world?.resize();
}
// Convertit la position du doigt dans le repère du jeu.
const local = (e: PointerEvent) => (rotated ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

// --- Navigation
function setMode(next: typeof mode) {
  mode = next;
  drag = null;
  const inRun = next === 'play' || next === 'pause';
  $('app').dataset.scene = inRun ? 'run' : 'village';
  $('panel').hidden = next !== 'pause' && next !== 'loading';
}

function leaveRun() {
  chain = null;
  bars.forEach(b => b.remove());
  bars.clear();
  $('place').textContent = '';
  $('boons').hidden = true;
}

// La carte est l'accueil ; le village est un écran à part.
function goHome() {
  leaveRun();
  setMode('screen');
  P.refreshQuests(save, today());
  showMap(save, mapActions);
}
function goVillage() {
  ui.hide();
  leaveRun();
  setMode('village');
}

const today = () => new Date().toLocaleDateString('sv');
const actions: ui.Actions = {
  close: goHome,
  changed: persist,
  go: where => (where === 'carte' ? goHome() : mapActions.go(where)),
};

const mapActions: MapActions = {
  changed: persist,
  go(where) {
    if (where === 'village') return goVillage();
    setMode('screen');
    if (where === 'chef') ui.showCommanders(save, actions);
    if (where === 'heros') ui.showHeroes(save, actions);
    if (where === 'forge') ui.showForge(save, actions);
    if (where === 'taverne') ui.showTavern(save, actions);
    if (where === 'quetes') ui.showQuests(save, actions);
  },
  legends: chapter => {
    setMode('screen');
    ui.showLegends(save, chapter, actions);
  },
  start(chapter, level) {
    ui.hide();
    chain = null;
    view.reset();
    state = createState({ ...P.runFor(save, chapter, level), rogue: true }, 1 + Math.floor(Math.random() * 1e6));
    selected = null;
    offered = '';
    skillBar();
    setMode('play');
  },
};

// Entre deux salles : trois bonus au choix. En mode Auto, le premier est pris.
let offered = '';
function boons() {
  const key = state.offer.join();
  if (save.auto && state.offer.length) chooseBoon(state, state.offer[0]);
  $('boons').hidden = !state.offer.length || mode !== 'play';
  if (!state.offer.length || key === offered) return;
  offered = key;
  $('cards').innerHTML = state.offer.map(id => {
    const b = boonById(id);
    return `<button data-boon="${id}">${tile(b.glyph, b.color)}<b>${b.name}</b><span>${b.text}</span></button>`;
  }).join('');
}
$('cards').addEventListener('click', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-boon]');
  if (el) chooseBoon(state, el.dataset.boon!);
});

function autoButton() {
  $('auto').classList.toggle('on', save.auto);
  $('auto').setAttribute('aria-pressed', `${save.auto}`);
}
$('auto').addEventListener('click', () => {
  save.auto = !save.auto;
  persist();
  autoButton();
});

// Niveau suivant en attente ; le décompte s'arrête quand le jeu est caché.
const CHAIN_DELAY = 4;
let chain: { left: number; go(): void } | null = null;

// Fin d'expédition (victoire, défaite ou abandon) : les récompenses sont données une seule fois.
function finish() {
  const won = state.status === 'won';
  const rooms = won ? state.waves.length : state.wave;
  const stars = won ? P.rate(state) : 0;
  P.refreshQuests(save, today());
  const prize = P.reward(save, state.dungeon, rooms, won, state.level, stars, Date.now());
  resetMap();
  persist();
  setMode('screen');
  $('boons').hidden = true;
  // En mode Auto, une victoire enchaîne sur le niveau suivant.
  const next = won && save.auto && !prize.choice ? P.following(save, state.dungeon, state.level) : null;
  const go = () => next && mapActions.start(next.chapter, next.level);
  chain = next ? { left: CHAIN_DELAY, go } : null;
  ui.showReward(won, state.waves.length, rooms, stars, prize, actions,
    next ? { label: `Chapitre ${next.chapter + 1} · Niveau ${next.level + 1}`, now: go } : undefined);
}

function showPause() {
  setMode('pause');
  $('title').textContent = 'Pause';
  $('text').textContent = state.boons.length ? `Bonus : ${state.boons.map(id => boonById(id).name).join(', ')}` : 'Abandonner garde les récompenses des salles déjà nettoyées.';
  $('go').textContent = 'Reprendre';
  $('legend').hidden = false;
  $('quit').hidden = false;
  $('quality').hidden = false;
  quality();
}

const LABELS: Record<Building, string> = { donjons: 'Carte', heros: 'Armée', forge: 'Forge', taverne: 'Taverne', autel: 'Autel' };
function openBuilding(b: Building) {
  if (mode !== 'village') return;
  if (b === 'autel') return;
  if (b === 'forge' && P.playerLevel(save) < P.UNLOCK.forge) return;
  setMode('screen');
  if (b === 'donjons') return goHome();
  if (b === 'heros') ui.showHeroes(save, actions);
  if (b === 'forge') ui.showForge(save, actions);
  if (b === 'taverne') ui.showTavern(save, actions);
}
for (const b of Object.keys(LABELS) as Building[]) {
  const label = document.createElement('button');
  label.id = `b-${b}`;
  label.addEventListener('click', () => openBuilding(b));
  $('labels').appendChild(label);
}

function villageHud() {
  const level = P.playerLevel(save);
  const next = P.PLAYER_LEVELS[level];
  $('purse').textContent = `Niveau ${level}${next ? ` · ${save.xp}/${next} XP` : ''} · ${save.gold} or`;
  for (const b of Object.keys(LABELS) as Building[]) {
    const el = $<HTMLButtonElement>(`b-${b}`);
    const p = village.anchor(b);
    el.style.left = `${p.x}px`;
    el.style.top = `${p.y}px`;
    const soon = b === 'autel';
    const locked = b === 'forge' && level < P.UNLOCK.forge;
    const news = (b === 'heros' && save.recruited.some(h => ui.pending(save, h))) || (b === 'taverne' && P.HEROES.some(h => P.canRecruit(save, h)));
    el.className = soon || locked ? 'locked' : news ? 'news' : '';
    const text = soon ? `${LABELS[b]} · bientôt` : locked ? `${LABELS[b]} · niveau ${P.UNLOCK.forge}` : LABELS[b];
    if (el.textContent !== text) el.textContent = text;
  }
}

// --- Commandes en combat
// Cible la plus proche du doigt, avec une marge confortable.
function pick(px: number, py: number, filter: (u: Unit) => boolean): Unit | undefined {
  let best: Unit | undefined, bestD = 44;
  for (const u of state.units) {
    if (u.hp <= 0 || !filter(u)) continue;
    for (const y of [0.2, view.height(u) * 0.5, view.height(u) * 0.85]) {
      const p = view.toScreen(u.x, y, u.z);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bestD) { best = u; bestD = d; }
    }
  }
  return best;
}

function command(heroId: number, px: number, py: number) {
  const target = pick(px, py, u => u.id !== heroId);
  if (target) return order(state, heroId, { type: 'target', id: target.id });
  const g = view.toGround(px, py);
  if (g) order(state, heroId, { type: 'move', x: g.x, z: g.z });
}

stage.addEventListener('pointerdown', e => {
  if (mode !== 'play' || drag) return;
  const { x, y } = local(e);
  const hero = pick(x, y, u => u.hero);
  if (hero) {
    selected = hero.id;
    drag = { id: hero.id, pointer: e.pointerId, x, y };
    stage.setPointerCapture(e.pointerId);
  } else if (selected !== null) command(selected, x, y);
});
stage.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  Object.assign(drag, local(e));
});
stage.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const { x, y } = local(e);
  const hero = state.units.find(u => u.id === drag!.id);
  // Un simple tap sur le héros le sélectionne seulement.
  if (hero && pick(x, y, () => true)?.id !== hero.id) command(hero.id, x, y);
  drag = null;
});
stage.addEventListener('pointercancel', () => (drag = null));

$('go').addEventListener('click', () => { if (mode === 'pause') setMode('play'); });
$('pause').addEventListener('click', () => { if (mode === 'play') { $('boons').hidden = true; offered = ''; showPause(); } });
const quality = () => ($('quality').textContent = `Qualité : ${gfx.high ? 'haute' : 'légère'}`);
$('quality').addEventListener('click', () => { gfx.set(!gfx.high); quality(); layout(); });
$('ult').addEventListener('click', () => { if (mode === 'play') useUltimate(state); });
$('quit').addEventListener('click', () => { if (mode === 'pause') finish(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') showPause(); });

// Effacer la progression : deux touchers pour éviter un accident.
let armed = 0;
$('reset').addEventListener('click', () => {
  if (Date.now() - armed > 3000) {
    armed = Date.now();
    $('reset').textContent = 'Toucher encore pour tout effacer';
    setTimeout(() => ($('reset').textContent = 'Recommencer'), 3000);
    return;
  }
  armed = 0;
  save = P.newSave();
  persist();
  resetMap();
  autoButton();
  $('reset').textContent = 'Recommencer';
});

$('credits').addEventListener('click', () => ($('thanks').hidden = !$('thanks').hidden));

// Plein écran, sur les appareils qui l'autorisent (pas l'iPhone).
if (document.fullscreenEnabled) {
  $('full').hidden = false;
  $('full').addEventListener('click', () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => ($('full').hidden = true));
  });
}
// Les boutons et la légende suivent la composition du groupe.
function skillBar() {
  const chief = commander(save.commander);
  $('ult').style.setProperty('--hero', chief.color);
  $('ult').setAttribute('aria-label', chief.ult.name);
  $('ult').innerHTML = `<img src="${preview.portrait(chief.id)}" alt=""><i></i>`;
  $('left').textContent = '';
  $('right').textContent = '';
  $('legend').textContent = '';
  state.party.forEach((kind, i) => {
    const active = ACTIVES[kind].find(a => a.id === state.actives[kind])!;
    const b = document.createElement('button');
    b.id = `skill-${kind}`;
    b.style.setProperty('--hero', ICONS[kind].color);
    b.setAttribute('aria-label', active.name);
    b.innerHTML = `${svg(active.id)}<span></span>`;
    b.addEventListener('click', () => { if (mode === 'play') useSkill(state, kind); });
    $(i < 2 ? 'left' : 'right').appendChild(b);
    const itemEl = document.createElement('li');
    itemEl.innerHTML = `<i style="--hero:${ICONS[kind].color}">${svg(active.id)}</i><em><b>${active.name}</b> : ${active.help}</em>`;
    $('legend').appendChild(itemEl);
  });
  const itemUlt = document.createElement('li');
  itemUlt.innerHTML = `<i style="--hero:${chief.color}">${svg(chief.ult.id)}</i><em><b>${chief.ult.name}</b> : ${chief.ult.text}</em>`;
  $('legend').appendChild(itemUlt);
}

// Le bouton d'ultime : le portrait du héros, qui se remplit avec la jauge.
function ultHud() {
  const b = $('ult') as HTMLButtonElement;
  b.style.setProperty('--left', `${360 - (state.charge / CHARGE.full) * 360}deg`);
  b.classList.toggle('ready', state.charge >= CHARGE.full);
  b.disabled = state.charge < CHARGE.full;
}

function hud() {
  ultHud();
  const seen = new Set<number>();
  for (const u of state.units) {
    if (u.hp <= 0) continue;
    seen.add(u.id);
    let bar = bars.get(u.id);
    if (!bar) {
      bar = document.createElement('div');
      bar.className = `bar ${u.hero ? 'hero' : 'foe'}`;
      bar.appendChild(document.createElement('i'));
      $('bars').appendChild(bar);
      bars.set(u.id, bar);
    }
    const p = view.toScreen(u.x, view.height(u), u.z);
    bar.style.transform = `translate(${p.x}px, ${p.y}px)`;
    (bar.firstChild as HTMLElement).style.width = `${(u.hp / state.stats[u.kind].hp) * 100}%`;
  }
  for (const [id, bar] of bars) if (!seen.has(id)) { bar.remove(); bars.delete(id); }

  for (const kind of state.party) {
    const hero = state.units.find(u => u.kind === kind)!;
    const b = $<HTMLButtonElement>(`skill-${kind}`);
    b.disabled = hero.hp <= 0 || hero.skill > 0 || state.phase !== 'fight';
    const left = hero.hp <= 0 ? 1 : hero.skill / state.power[kind].cooldown;
    b.style.setProperty('--left', `${left * 360}deg`);
    b.lastElementChild!.textContent = hero.hp <= 0 ? 'K.O.' : hero.skill > 0 ? `${Math.ceil(hero.skill)}` : '';
  }
  $('wave').textContent = `Salle ${state.wave + 1} / ${state.waves.length}`;

  // Annonce entre deux salles.
  const resting = state.pan > 0 && state.travel < TRAVEL.rest;
  $('place').textContent = state.phase !== 'travel' ? '' : resting ? 'Salle nettoyée !' : state.rooms[state.wave];

  const hero = drag && state.units.find(u => u.id === drag!.id);
  line.style.display = hero ? '' : 'none';
  if (drag && hero) {
    const from = view.toScreen(hero.x, 0.6, hero.z);
    const target = pick(drag.x, drag.y, u => u.id !== hero.id);
    line.setAttribute('x1', `${from.x}`);
    line.setAttribute('y1', `${from.y}`);
    line.setAttribute('x2', `${drag.x}`);
    line.setAttribute('y2', `${drag.y}`);
    line.setAttribute('stroke', !target ? '#ffffff' : target.hero ? '#6dff8a' : '#ff6a4d');
  }
}

// Chiffres de dégâts et de soins qui s'envolent.
function numbers() {
  for (const fx of state.fx) {
    if (!fx.amount || (fx.type !== 'hit' && fx.type !== 'heal')) continue;
    const p = view.toScreen(fx.x, 1.8, fx.z);
    const el = document.createElement('b');
    el.className = `num ${fx.type}`;
    el.textContent = `${fx.type === 'heal' ? '+' : ''}${fx.amount}`;
    el.style.left = `${p.x + (Math.random() - 0.5) * 24}px`;
    el.style.top = `${p.y}px`;
    el.addEventListener('animationend', () => el.remove());
    $('bars').appendChild(el);
  }
}

// Le nom du boss s'affiche pendant son entrée en scène.
function bossBanner() {
  const boss = view.introducing() ? state.units.find(u => isBoss(u.kind)) : undefined;
  const el = $('boss');
  el.hidden = !boss;
  if (boss) el.innerHTML = `<b>${STATS[boss.kind].name}</b><small>${DUNGEONS[state.dungeon].name}</small>`;
}

function ultBanner() {
  const chief = commander(save.commander), el = $('cry');
  el.style.setProperty('--hero', chief.color);
  el.innerHTML = `<img src="${preview.portrait(chief.id)}" alt=""><div><b>${chief.ult.name}</b><small>${chief.name}</small></div>`;
  el.hidden = false;
  setTimeout(() => (el.hidden = true), 1600);
}

// Pas de temps fixe : même vitesse sur un écran 60 Hz ou 120 Hz.
const STEP = 1 / 60;
let last = performance.now(), acc = 0, pilot = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (mode === 'play') {
    gfx.measure(dt);
    acc = view.held() ? 0 : acc + dt;
    while (acc >= STEP) {
      if (save.auto && (pilot += STEP) >= 0.4) { pilot = 0; autoplay(state); }
      step(state, STEP);
      acc -= STEP;
    }
    boons();
  }
  if (mode === 'play' || mode === 'pause') {
    view.sync(state, selected, mode === 'pause' ? 0 : dt, now / 1000);
    numbers();
    bossBanner();
    if (state.fx.some(f => f.type === 'ult')) ultBanner();
    state.fx = [];
    hud();
    if (mode === 'play' && state.status !== 'playing') finish();
  } else {
    // La carte est sa propre scène ; partout ailleurs, le village sert de fond.
    const title = $('screen').dataset.title;
    if (!$('screen').hidden && (title === 'carte' || title === 'Quêtes quotidiennes')) {
      world.render(dt, now / 1000);
      placeTags();
    } else {
      village.render();
      villageHud();
    }
    preview.animate(dt);
    if (chain && mode === 'screen') {
      chain.left -= dt;
      const count = document.getElementById('countdown');
      if (count) count.textContent = `${Math.max(1, Math.ceil(chain.left))}`;
      if (chain.left <= 0) chain.go();
    }
  }
  requestAnimationFrame(frame);
}

interface Snapshot { save?: P.Save; run?: State }

async function boot(saved: unknown) {
  layout();
  addEventListener('resize', layout);
  setMode('loading');
  $('title').textContent = 'Les Veilleurs de Cendreval';
  $('text').textContent = 'Chargement…';
  $('go').hidden = true;
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    $('scene').appendChild(renderer.domElement);
    const models = await loadModels();
    gfx = createGfx(renderer);
    view = createView($('scene'), renderer, models, gfx);
    village = createVillage($('scene'), renderer, models, gfx);
    world = createWorld($('scene'), models, gfx);
    useWorld(world);
    // Si la police manque, le jeu garde celle du téléphone.
    await new FontFace('Lilita', `url(${lilita})`).load().then(f => document.fonts.add(f)).catch(() => {});
    preview = createPreview(models);
    ui.usePreview(preview);
  } catch (error) {
    console.error(error);
    $('text').textContent = 'Le jeu n’a pas pu démarrer sur cet appareil. Recharge la page pour réessayer.';
    return;
  }
  $('go').hidden = false;
  layout();
  const old = saved as Snapshot | undefined;
  if (old?.save) save = P.parseSave(JSON.stringify(old.save));
  if (old?.run?.v === VERSION) { state = old.run; skillBar(); showPause(); } else goHome();
  autoButton();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ save, run: mode === 'play' || mode === 'pause' ? state : undefined }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data);
