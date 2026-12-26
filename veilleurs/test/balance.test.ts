import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../tools/balance.mjs';
import { COMMANDER_IDS, HEROES } from '../src/progress.ts';

test('équilibre : aucun personnage nu ne s’écarte de la moyenne', () => {
  const scores = HEROES.map(h => [h, measure(h).score]);
  const mean = scores.reduce((a, [, v]) => a + v, 0) / scores.length;
  const out = scores.filter(([, v]) => Math.abs(v - mean) > 0.18).map(([h, v]) => `${h} ${v.toFixed(2)}`);
  assert.deepEqual(out, [], `moyenne ${mean.toFixed(2)}`);
});

test('équilibre : aucun héros commandant ne domine les autres', () => {
  const scores = COMMANDER_IDS.map(id => [id, measure('gardien', 520, id).score]);
  const mean = scores.reduce((a, [, v]) => a + v, 0) / scores.length;
  const out = scores.filter(([, v]) => Math.abs(v - mean) > 0.18).map(([id, v]) => `${id} ${v.toFixed(2)}`);
  assert.deepEqual(out, [], `moyenne ${mean.toFixed(2)}`);
});
