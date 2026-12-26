// Banc d'équilibrage : chaque personnage remplace son homologue dans un même groupe,
// qui affronte en mode Auto le boss des deux chapitres. Usage : node --experimental-strip-types tools/balance.mjs
import * as P from '../src/progress.ts';
import { createState, step, chooseBoon } from '../src/sim.ts';
import { autoplay } from '../src/auto.ts';
import { CLASS, DUNGEONS } from '../src/config.ts';

const BASE = ['gardien', 'pretresse', 'mage', 'rodeuse'];
export function measure(hero, xp = 520, chief = 'aldara') {
  const slot = { gardien: 0, pretresse: 1, mage: 2, rodeuse: 3, barbare: 2, voleuse: 3 }[CLASS[hero]];
  const party = BASE.map((h, i) => (i === slot ? hero : h));
  let wins = 0, hp = 0, time = 0, runs = 0;
  // Plusieurs forces d'ennemis : un seul combat se joue à un cheveu près.
  for (const chapter of [0, 1]) for (let k = 0; k < 9; k++) {
    const save = P.newSave();
    save.xp = chapter ? 1500 : xp;
    save.party = party;
    save.commander = chief;
    save.commanders = [chief];
    const run = P.runFor(save, chapter);
    const force = (0.8 + k * 0.08) / DUNGEONS[chapter].tune[4];
    for (const e of ['squelette', 'brute', 'dragon', 'liche']) {
      run.stats[e].hp = Math.round(run.stats[e].hp * force);
      run.stats[e].damage = Math.round(run.stats[e].damage * force);
    }
    const s = createState(run, k + 1);
    for (let t = 0, i = 0; t < 400 && s.status === 'playing'; t += 0.05, i++) {
      if (s.offer.length) chooseBoon(s, s.offer[0]);
      if (i % 8 === 0) autoplay(s);
      step(s, 0.05);
      s.fx.length = 0;
    }
    runs++;
    if (s.status === 'won') { wins++; time += s.time; hp += s.units.filter(u => u.hero).reduce((a, u) => a + u.hp / s.stats[u.kind].hp, 0) / 4; }
  }
  return { wins: wins / runs, time: wins ? time / wins : 0, hp: wins ? hp / wins : 0, score: (wins + hp * 0.5) / runs };
}
if (process.argv[1].endsWith('balance.mjs')) {
  for (const id of P.COMMANDER_IDS) console.log('héros', id.padEnd(9), `score ${measure('gardien', 520, id).score.toFixed(2)}`);
  for (const h of P.HEROES) {
    const r = measure(h);
    console.log(h.padEnd(10), CLASS[h].padEnd(10), `victoires ${(r.wins * 100).toFixed(0)}%`, `durée ${r.time.toFixed(0)}s`, `vie restante ${(r.hp * 100).toFixed(0)}%`, `score ${r.score.toFixed(2)}`);
  }
}
