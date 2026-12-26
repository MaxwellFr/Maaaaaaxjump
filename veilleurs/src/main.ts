import { SKILLS, STATS, WAVES } from './config.ts';
import type { HeroKind } from './config.ts';
import { VERSION, createState, order, step, useSkill } from './sim.ts';
import type { State, Unit } from './sim.ts';
import { createView } from './render.ts';

declare global {
  interface Window {
    claude?: { hot?: { data?: unknown; snapshot?: (f: () => unknown) => void; ready?: (f: (d: unknown) => void) => void } };
  }
}

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const stage = $('stage');
const view = createView($('scene'));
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

function command(heroId: number, px: number, py: number) {
  const target = pick(px, py, u => u.id !== heroId);
  if (target) return order(state, heroId, { type: 'target', id: target.id });
  const g = view.toGround(px, py);
  if (g) order(state, heroId, { type: 'move', x: g.x, z: g.z });
}

stage.addEventListener('pointerdown', e => {
  if (mode !== 'play' || drag) return;
  const hero = pick(e.clientX, e.clientY, u => u.hero);
  if (hero) {
    selected = hero.id;
    drag = { id: hero.id, pointer: e.pointerId, x: e.clientX, y: e.clientY };
    stage.setPointerCapture(e.pointerId);
  } else if (selected !== null) command(selected, e.clientX, e.clientY);
});
stage.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
});
stage.addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.pointer) return;
  const hero = state.units.find(u => u.id === drag!.id);
  // Un simple tap sur le héros le sélectionne seulement.
  if (hero && pick(e.clientX, e.clientY, () => true)?.id !== hero.id) command(hero.id, e.clientX, e.clientY);
  drag = null;
});
stage.addEventListener('pointercancel', () => (drag = null));

function show(next: typeof mode, title = '', text = '', button = '') {
  mode = next;
  drag = null;
  $('panel').hidden = next === 'play';
  $('title').textContent = title;
  $('text').textContent = text;
  $('go').textContent = button;
}

const showMenu = () => show('menu', 'Les Veilleurs de Cendreval', 'Glisse ton doigt d’un héros vers un ennemi pour attaquer, vers le sol pour te déplacer. Sœur Ysolde soigne les alliés vers qui tu la glisses. Les gobelins la visent : protège-la !', 'Aux armes !');
const showPause = () => show('pause', 'Pause', '', 'Reprendre');

$('go').addEventListener('click', () => {
  if (mode === 'end') { state = createState(); selected = null; }
  show('play');
});
$('pause').addEventListener('click', () => { if (mode === 'play') showPause(); });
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
    b.disabled = hero.hp <= 0 || hero.skill > 0;
    const wait = hero.hp <= 0 ? ' (K.O.)' : hero.skill > 0 ? ` ${Math.ceil(hero.skill)} s` : '';
    b.textContent = SKILLS[kind].label + wait;
  }
  $('wave').textContent = `Vague ${state.wave + 1} / ${WAVES.length}`;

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

// Pas de temps fixe : même vitesse sur un écran 60 Hz ou 120 Hz.
const STEP = 1 / 60;
let last = performance.now(), acc = 0;
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const fx: State['fx'] = [];
  if (mode === 'play') {
    acc += dt;
    while (acc >= STEP) { step(state, STEP); fx.push(...state.fx); state.fx = []; acc -= STEP; }
    if (state.status === 'won') show('end', 'Victoire !', 'Vharn le Cendré est tombé. Cendreval est sauvée.', 'Rejouer');
    if (state.status === 'lost') show('end', 'Les ruines sont perdues…', `Les Veilleurs sont tombés à la vague ${state.wave + 1}.`, 'Réessayer');
  }
  state.fx = fx;
  view.sync(state, selected, mode === 'play' ? dt : 0, now / 1000);
  state.fx = [];
  hud();
  requestAnimationFrame(frame);
}

function boot(saved: unknown) {
  const old = saved as State | undefined;
  if (old?.v === VERSION) { state = old; showPause(); } else showMenu();
  view.resize();
  addEventListener('resize', view.resize);
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => (mode === 'menu' ? {} : state));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot);
else boot(window.claude?.hot?.data);
