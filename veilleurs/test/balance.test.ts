import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../tools/balance.mjs';
import { HEROES } from '../src/progress.ts';

test('équilibre : aucun personnage nu ne s’écarte de la moyenne', () => {
  const scores = HEROES.map(h => [h, measure(h).score]);
  const mean = scores.reduce((a, [, v]) => a + v, 0) / scores.length;
  const out = scores.filter(([, v]) => Math.abs(v - mean) > 0.18).map(([h, v]) => `${h} ${v.toFixed(2)}`);
  assert.deepEqual(out, [], `moyenne ${mean.toFixed(2)}`);
});
