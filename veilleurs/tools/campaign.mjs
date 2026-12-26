// Banc de difficulté : la campagne est jouée dans l'ordre, sans rien dépenser (ni talents, ni
// équipement), et pour chaque niveau on cherche jusqu'où les ennemis peuvent être renforcés.
// marge 1,00 : tout juste gagnable ; 1,30 : 30 % de réserve. Usage : node --experimental-strip-types tools/campaign.mjs
import * as P from '../src/progress.ts';
import { createState, step, chooseBoon } from '../src/sim.ts';
import { autoplay } from '../src/auto.ts';
import { DUNGEONS, LEVELS } from '../src/config.ts';

function play(save, chapter, level, force, seed) {
  const run = P.runFor(save, chapter, level);
  for (const e of ['squelette', 'brute', 'dragon', 'liche']) {
    run.stats[e].hp = Math.round(run.stats[e].hp * force);
    run.stats[e].damage = Math.round(run.stats[e].damage * force);
  }
  const s = createState(run, seed);
  for (let t = 0, i = 0; t < 400 && s.status === 'playing'; t += 0.05, i++) {
    if (s.offer.length) chooseBoon(s, s.offer[0]);
    if (i % 8 === 0) autoplay(s);
    step(s, 0.05);
    s.fx.length = 0;
  }
  return s;
}

export function campaign() {
  const save = P.newSave(), rows = [];
  for (let chapter = 0; chapter < DUNGEONS.length; chapter++) for (let level = 0; level < LEVELS.length; level++) {
    if (P.freePick(save)) P.recruit(save, 'rodeuse');
    let lo = 0.2, hi = 4;
    for (let k = 0; k < 9; k++) {
      const mid = (lo + hi) / 2;
      const wins = [1, 2, 3].filter(seed => play(save, chapter, level, mid, seed).status === 'won').length;
      if (wins >= 2) lo = mid; else hi = mid;
    }
    const s = play(save, chapter, level, 1, 1);
    rows.push({ chapter, level, size: save.party.length, margin: lo, won: s.status === 'won', time: s.time });
    P.reward(save, chapter, s.waves.length, true, level, 1, 0);
  }
  return rows;
}
if (process.argv[1].endsWith('campaign.mjs')) {
  for (const r of campaign()) console.log(`${r.chapter + 1}-${r.level + 1}`, `${r.size} combattant(s)`, `marge ${r.margin.toFixed(2)}`, r.won ? 'gagné' : 'PERDU', `${r.time.toFixed(0)} s`);
}
