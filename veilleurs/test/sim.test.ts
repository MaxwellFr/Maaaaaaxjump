import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cameraShift, baseRun, createState, order, step, useSkill } from '../src/sim.ts';
import { SPAN, STATS } from '../src/config.ts';
import type { State } from '../src/sim.ts';

const run = (s: State, seconds: number, each?: (s: State) => void) => {
  for (let i = 0; i < seconds * 60 && s.status === 'playing'; i++) { each?.(s); step(s, 1 / 60); }
};
const hero = (s: State, kind: string) => s.units.find(u => u.kind === kind)!;
const ready = () => {
  const s = createState();
  while (s.phase !== 'fight') step(s, 1 / 60);
  return s;
};

// Joueur simulé : squelettes d'abord, soin du plus blessé, sortir des zones de feu.
function playWell(s: State) {
  const foes = s.units.filter(u => !u.hero);
  const prey = foes.find(u => u.kind === 'squelette') ?? foes[0];
  const party = s.units.filter(u => u.hero && u.hp > 0);
  const ratio = (u: (typeof party)[number]) => u.hp / STATS[u.kind].hp;
  const weakest = [...party].sort((a, b) => ratio(a) - ratio(b))[0];
  for (const h of party) {
    const m = s.slam;
    if (m && Math.hypot(h.x - m.x, h.z - m.z) < 3) order(s, h.id, { type: 'move', x: m.x > 0 ? m.x - 3.5 : m.x + 3.5, z: h.z });
    else if (h.kind === 'pretresse') order(s, h.id, { type: 'target', id: weakest.id });
    else if (prey) order(s, h.id, { type: 'target', id: prey.id });
  }
  if (foes.length > 2) { useSkill(s, 'gardien'); useSkill(s, 'mage'); }
  if (foes.some(f => f.kind !== 'squelette')) useSkill(s, 'rodeuse');
  if (party.filter(h => ratio(h) < 0.6).length > 1) useSkill(s, 'pretresse');
}

test('seule la prêtresse peut viser un allié', () => {
  const s = ready();
  order(s, hero(s, 'gardien').id, { type: 'target', id: hero(s, 'mage').id });
  assert.equal(hero(s, 'gardien').order, null);
});

test('la prêtresse soigne un allié blessé', () => {
  const s = ready();
  const foe = s.units.find(u => !u.hero)!;
  s.units = s.units.filter(u => u.hero).concat(foe);
  foe.x = 8; foe.z = 4; foe.hp = 9999;
  hero(s, 'gardien').hp = 50;
  order(s, hero(s, 'pretresse').id, { type: 'target', id: hero(s, 'gardien').id });
  run(s, 2);
  assert.ok(hero(s, 'gardien').hp > 50);
});

test('sans aucun ordre, la partie se perd', () => {
  const s = createState(baseRun(0, ['gardien', 'pretresse']));
  run(s, 300);
  assert.equal(s.status, 'lost');
});

test('en jouant activement, la partie se gagne', () => {
  const s = createState();
  let tick = 0;
  run(s, 300, st => { if (tick++ % 30 === 0) playWell(st); });
  assert.equal(s.status, 'won', `vague ${s.wave + 1}`);
});

test('les ennemis attendent que le groupe soit arrivé', () => {
  const s = createState();
  const before = s.units.filter(u => !u.hero).map(u => [u.x, u.z]);
  run(s, 0.5);
  assert.equal(s.phase, 'travel');
  assert.deepEqual(s.units.filter(u => !u.hero).map(u => [u.x, u.z]), before);
});

test('salle nettoyée : la suivante est déjà peuplée et le trajet est continu', () => {
  const s = ready();
  const worldX = () => hero(s, 'gardien').x + s.wave * SPAN;
  s.units = s.units.filter(u => u.hero);
  const before = worldX();
  step(s, 1 / 60);
  assert.equal(s.wave, 1);
  assert.equal(s.phase, 'travel');
  assert.ok(s.units.some(u => !u.hero));
  assert.ok(Math.abs(worldX() - before) < 0.1, 'pas de téléportation');
  assert.equal(cameraShift(s), -SPAN, 'la caméra part de la salle quittée');
  run(s, 6);
  assert.equal(s.phase, 'fight');
  assert.equal(cameraShift(s), -0);
});
