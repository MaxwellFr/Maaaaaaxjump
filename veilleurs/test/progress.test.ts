import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/progress.ts';
import { createState, order, step, useSkill } from '../src/sim.ts';
import type { State } from '../src/sim.ts';

// Joueur simulé, raisonnable mais pas parfait.
export function bot(s: State) {
  const foes = s.units.filter(u => !u.hero);
  const prey = foes.find(u => u.kind === 'squelette') ?? foes[0];
  const party = s.units.filter(u => u.hero && u.hp > 0);
  const ratio = (u: (typeof party)[number]) => u.hp / s.stats[u.kind].hp;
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
export function play(save: P.Save, dungeon: number, active = true) {
  const s = createState(P.runFor(save, dungeon));
  for (let i = 0; i < 60 * 600 && s.status === 'playing'; i++) {
    if (active && i % 30 === 0) bot(s);
    step(s, 1 / 60);
  }
  return s;
}

test('une partie perdue rapporte quand même de quoi progresser', () => {
  const save = P.newSave();
  const r = P.reward(save, 0, 2, false);
  assert.ok(r.gold > 0 && r.xp > 0);
  assert.equal(P.playerLevel(save), 2, 'la forge se débloque dès la première sortie');
});

test('première victoire : objet unique et donjon suivant débloqué, une seule fois', () => {
  const save = P.newSave();
  assert.equal(P.unlocked(save, 1), false);
  assert.equal(P.reward(save, 0, 4, true).item, 'croc');
  assert.equal(P.unlocked(save, 1), true);
  assert.equal(P.reward(save, 0, 4, true).item, null);
});

test('talents : un point par niveau, avec prérequis', () => {
  const save = P.newSave();
  P.learn(save, 'gardien', 'rempart');
  assert.deepEqual(save.talents.gardien, [], 'aucun point au niveau 1');
  save.xp = 200;
  P.learn(save, 'gardien', 'defi');
  assert.deepEqual(save.talents.gardien, [], 'prérequis manquant');
  P.learn(save, 'gardien', 'rempart');
  P.learn(save, 'gardien', 'defi');
  assert.deepEqual(save.talents.gardien, ['rempart', 'defi']);
  assert.ok(P.runFor(save, 0).stats.gardien.hp > P.runFor(P.newSave(), 0).stats.gardien.hp * 1.25);
});

test('forge et équipement', () => {
  const save = P.newSave();
  save.gold = 1000; save.xp = 500;
  assert.equal(P.craft(save, 'arme2'), false, 'forge trop petite');
  assert.equal(P.craft(save, 'arme1'), true);
  assert.equal(P.upgradeForge(save), true);
  assert.equal(P.craft(save, 'arme2'), true);
  const [a, b] = save.items;
  P.equip(save, 'mage', a.uid);
  P.equip(save, 'mage', b.uid);
  assert.deepEqual([a.by, b.by], [null, 'mage']);
  P.equip(save, 'rodeuse', b.uid);
  assert.equal(b.by, 'rodeuse');
});

test('une sauvegarde incomplète ou abîmée se relit', () => {
  assert.equal(P.parseSave('{{').gold, 0);
  const s = P.parseSave('{"gold":42,"talents":{"mage":["brasier"]},"items":[{"uid":1,"id":"disparu","by":null}]}');
  assert.equal(s.gold, 42);
  assert.deepEqual(s.talents.gardien, []);
  assert.deepEqual(s.items, []);
});

test('équilibre : le premier donjon se gagne en jouant, le second demande de progresser', () => {
  const fresh = P.newSave();
  assert.equal(play(fresh, 0).status, 'won');
  assert.equal(play(fresh, 0, false).status, 'lost');
  assert.equal(play(fresh, 1).status, 'lost');
  const strong = P.newSave();
  strong.xp = 520;
  strong.talents = { gardien: ['rempart', 'riposte', 'defi'], pretresse: ['grace', 'aube', 'ferveur'], mage: ['brasier', 'meteores', 'celerite'], rodeuse: ['oeil', 'cadence', 'empennage'] };
  P.HEROES.forEach((h, i) => {
    strong.items.push({ uid: i * 2 + 1, id: 'arme2', by: h }, { uid: i * 2 + 2, id: 'armure2', by: h });
  });
  assert.equal(play(strong, 1).status, 'won');
});
