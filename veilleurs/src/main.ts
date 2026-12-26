import { SKILLS, STAGES, STATS, TRAVEL, WAVES } from './config.ts';
import type { HeroKind } from './config.ts';
import { VERSION, createState, order, step, useSkill } from './sim.ts';
import type { State, Unit } from './sim.ts';
import { createView } from './render.ts';
import { loadModels } from './models.ts';
import { ICONS } from './icons.ts';

declare global {
  interface Window {
    claude?: { hot?: { data?: unknown; snapshot?: (f: () => unknown) => void; ready?: (f: (d: unknown) => void) => void } };
  }
}

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const stage = $('stage');
let view: ReturnType<typeof createView>;
const line = $<SVGLineElement>('line');
const bars = new Map<number, HTMLElement>();
const skills = Object.keys(SKILLS) as HeroKind[];

let state: State = createState();
let mode: 'menu' | 'play' | 'pause' | 'end' = 'menu';
let selected: number | null = null;
let drag: { id: number; pointer: number; x: number; y: number } | null = null;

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

// Le jeu est toujours à l'horizontale : sur un écran tenu debout, on le fait pivoter.
let rotated = false;
function layout() {
  rotated = innerHeight > innerWidth;
  const app = $('app');
  app.classList.toggle('rotated', rotated);
  app.style.width = `${rotated ? innerHeight : innerWidth}px`;
  app.style.height = `${rotated ? innerWidth : innerHeight}px`;
  app.style.transform = rotated ? `translateX(${innerWidth}px) rotate(90deg)` : '';
  view?.resize();
}
// Convertit la position du doigt dans le repère du jeu.
const local = (e: PointerEvent) => (rotated ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });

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

function show(next: typeof mode, title = '', text = '', button = '') {
  mode = next;
  drag = null;
  $('panel').hidden = next === 'play';
  $('legend').hidden = next !== 'pause';
  $('quit').hidden = next !== 'pause' && next !== 'end';
  $('title').textContent = title;
  $('text').textContent = text;
  $('go').textContent = button;
}

const showMenu = () => show('menu', 'Les Veilleurs de Cendreval', 'Glisse ton doigt d’un héros vers un ennemi pour attaquer, vers le sol pour te déplacer. Sœur Ysolde soigne les alliés vers qui tu la glisses. Les squelettes la visent : protège-la !', 'Aux armes !');
const showPause = () => show('pause', 'Pause', '', 'Reprendre');

$('go').addEventListener('click', () => {
  if (mode === 'end') { state = createState(); selected = null; view.reset(); }
  show('play');
});
$('pause').addEventListener('click', () => { if (mode === 'play') showPause(); });
// Abandonne la partie et revient à l'accueil.
$('quit').addEventListener('click', () => {
  state = createState();
  selected = null;
  view.reset();
  showMenu();
});
// Plein écran, sur les appareils qui l'autorisent (pas l'iPhone).
if (document.fullscreenEnabled) {
  $('full').hidden = false;
  $('full').addEventListener('click', () => {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => ($('full').hidden = true));
  });
}
for (const kind of skills) {
  const b = $(`skill-${kind}`);
  b.style.setProperty('--hero', ICONS[kind].color);
  b.setAttribute('aria-label', SKILLS[kind].label);
  b.innerHTML = `${ICONS[kind].art}<span></span>`;
  const item = document.createElement('li');
  item.innerHTML = `<i style="--hero:${ICONS[kind].color}">${ICONS[kind].art}</i><em><b>${SKILLS[kind].label}</b> : ${ICONS[kind].help}</em>`;
  $('legend').appendChild(item);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') showPause(); });
for (const kind of skills) $(`skill-${kind}`).addEventListener('click', () => { if (mode === 'play') useSkill(state, kind); });

function hud() {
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
    (bar.firstChild as HTMLElement).style.width = `${(u.hp / STATS[u.kind].hp) * 100}%`;
  }
  for (const [id, bar] of bars) if (!seen.has(id)) { bar.remove(); bars.delete(id); }

  for (const kind of skills) {
    const hero = state.units.find(u => u.kind === kind)!;
    const b = $<HTMLButtonElement>(`skill-${kind}`);
    b.disabled = hero.hp <= 0 || hero.skill > 0 || state.phase !== 'fight';
    const left = hero.hp <= 0 ? 1 : hero.skill / SKILLS[kind].cooldown;
    b.style.setProperty('--left', `${left * 360}deg`);
    b.lastElementChild!.textContent = hero.hp <= 0 ? 'K.O.' : hero.skill > 0 ? `${Math.ceil(hero.skill)}` : '';
  }
  $('wave').textContent = `Vague ${state.wave + 1} / ${WAVES.length}`;

  // Annonce entre deux salles.
  const resting = state.pan > 0 && state.travel < TRAVEL.rest;
  $('place').textContent = state.phase !== 'travel' ? '' : resting ? 'Salle nettoyée !' : STAGES[state.wave];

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

// Pas de temps fixe : même vitesse sur un écran 60 Hz ou 120 Hz.
const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (mode === 'play') {
    acc += dt;
    while (acc >= STEP) { step(state, STEP); acc -= STEP; }
    if (state.status === 'won') show('end', 'Victoire !', 'Vharn le Cendré est tombé. Cendreval est sauvée.', 'Rejouer');
    if (state.status === 'lost') show('end', 'Les ruines sont perdues…', `Les Veilleurs sont tombés à la vague ${state.wave + 1}.`, 'Réessayer');
  }
  view.sync(state, selected, mode === 'pause' ? 0 : dt, now / 1000);
  numbers();
  state.fx = [];
  hud();
  requestAnimationFrame(frame);
}

async function boot(saved: unknown) {
  layout();
  addEventListener('resize', layout);
  const go = $<HTMLButtonElement>('go');
  show('menu', 'Les Veilleurs de Cendreval', '', 'Chargement…');
  go.disabled = true;
  try {
    view = createView($('scene'), await loadModels());
  } catch (error) {
    console.error(error);
    $('text').textContent = 'Le jeu n’a pas pu démarrer sur cet appareil. Recharge la page pour réessayer.';
    return;
  }
  go.disabled = false;
  const old = saved as State | undefined;
  if (old?.v === VERSION) { state = old; showPause(); } else showMenu();
  layout();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => (mode === 'menu' ? {} : state));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data);
