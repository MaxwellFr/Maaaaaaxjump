import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, order, step, useSkill } from '../src/sim.ts';
import type { State } from '../src/sim.ts';

const run = (s: State, seconds: number, each?: (s: State) => void) => {
  for (let i = 0; i < seconds * 60 && s.status === 'playing'; i++) { each?.(s); step(s, 1 / 60); }
};
const hero = (s: State, kind: string) => s.units.find(u => u.kind === kind)!;

test('le soin ne peut pas être donné par le chef', () => {
  const s = createState();
  order(s, hero(s, 'chef').id, { type: 'target', id: hero(s, 'patissiere').id });
  assert.equal(hero(s, 'chef').order, null);
});

test('la pâtissière soigne un allié blessé', () => {
  const s = createState();
  s.units = s.units.filter(u => u.hero).concat(s.units.filter(u => !u.hero).slice(0, 1));
  const foe = s.units.find(u => !u.hero)!;
  foe.x = 8; foe.z = 4;
  hero(s, 'chef').hp = 50;
  order(s, hero(s, 'patissiere').id, { type: 'target', id: hero(s, 'chef').id });
  run(s, 2);
  assert.ok(hero(s, 'chef').hp > 50);
});

test('sans aucun ordre, la partie se perd', () => {
  const s = createState();
  run(s, 300);
  assert.equal(s.status, 'lost');
});

test('en jouant activement, la partie se gagne', () => {
  const s = createState();
  run(s, 300, st => {
    const chef = hero(st, 'chef'), healer = hero(st, 'patissiere');
    const foes = st.units.filter(u => !u.hero);
    const prey = foes.find(u => u.kind === 'tomate') ?? foes[0];
    for (const h of [chef, healer]) {
      const slam = st.slam;
      if (slam && Math.hypot(h.x - slam.x, h.z - slam.z) < 3) {
        order(st, h.id, { type: 'move', x: slam.x > 0 ? slam.x - 3.5 : slam.x + 3.5, z: h.z });
      } else if (h === chef && prey) order(st, h.id, { type: 'target', id: prey.id });
      else if (h === healer) order(st, h.id, { type: 'target', id: chef.hp > 0 && chef.hp / 320 < healer.hp / 170 ? chef.id : healer.id });
    }
    if (foes.length > 2) useSkill(st, 'chef');
    if (healer.hp < 90 || (chef.hp > 0 && chef.hp < 150)) useSkill(st, 'patissiere');
  });
  assert.equal(s.status, 'won', `vague ${s.wave + 1}`);
});
