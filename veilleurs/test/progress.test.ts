import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/progress.ts';
import { baseRun, chooseBoon, createState, order, step, useSkill, useUltimate } from '../src/sim.ts';
import { autoplay } from '../src/auto.ts';
import { ACTIVES, BOSS_LEVEL, LEVELS } from '../src/config.ts';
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

// Une partie où les quatre premiers combattants sont déjà réunis.
function full(): P.Save {
  const save = P.newSave();
  save.recruited = ['gardien', 'pretresse', 'mage', 'rodeuse'];
  save.party = [...save.recruited];
  save.stars = { '1-3': 1 };
  save.cleared = [0];
  save.picked = true;
  return save;
}

test('une partie perdue rapporte quand même de quoi progresser', () => {
  const save = full();
  const r = P.reward(save, 0, 2, false);
  assert.ok(r.gold > 0 && r.xp > 0);
  assert.equal(P.playerLevel(save), 2, 'la forge se débloque dès la première sortie');
});

test('première victoire : objet unique et donjon suivant débloqué, une seule fois', () => {
  const save = full();
  save.cleared = [];
  assert.equal(P.unlocked(save, 1), false);
  assert.equal(P.reward(save, 0, 4, true).item, 'croc');
  assert.equal(P.unlocked(save, 1), true);
  assert.equal(P.reward(save, 0, 4, true).item, null);
});

test('arbre de talents : des rangs, voie par voie', () => {
  const save = full();
  P.learn(save, 'gardien', 'rempart');
  assert.deepEqual(save.talents.gardien, [], 'aucun point au niveau 1');
  save.xp = 160;   // niveau 3 : quatre points
  P.learn(save, 'gardien', 'acier');
  assert.deepEqual(save.talents.gardien, [], 'il faut finir le talent au-dessus');
  for (let i = 0; i < 3; i++) P.learn(save, 'gardien', 'rempart');
  P.learn(save, 'gardien', 'rempart');
  assert.equal(P.rankOf(save, 'gardien', 'rempart'), 3, 'trois rangs au maximum');
  P.learn(save, 'gardien', 'acier');
  P.learn(save, 'gardien', 'acier');
  assert.equal(P.rankOf(save, 'gardien', 'acier'), 1, 'plus de point');
  assert.ok(Math.abs(P.runFor(save, 0).perks.gardien.armor - 0.05) < 1e-9);
  P.resetTalents(save, 'gardien');
  assert.equal(P.freePoints(save, 'gardien'), 4);
});

test('objets et compétences s’améliorent avec l’or', () => {
  const save = full();
  save.gold = 1000; save.xp = 160;
  P.craft(save, 'torse1');
  const [armor] = save.items;
  P.equip(save, 'mage', armor.uid);
  const before = P.runFor(save, 0);
  while (P.enhance(save, armor.uid));
  assert.equal(armor.plus, 4, 'la forge de niveau 1 limite à +4');
  P.togglePassive(save, 'mage', 'barriere');
  assert.equal(P.upgradeSkill(save, 'mage', 'pluie'), true);
  assert.equal(P.upgradeSkill(save, 'mage', 'barriere'), true);
  const after = P.runFor(save, 0);
  assert.ok(after.stats.mage.hp > before.stats.mage.hp);
  assert.ok(after.power.mage.skill > before.power.mage.skill);
  assert.ok(after.perks.mage.armor > 0.2);
});

test('passives et compétence principale se débloquent avec les niveaux', () => {
  const save = full();
  P.togglePassive(save, 'mage', 'barriere');
  P.chooseActive(save, 'mage', 'nova');
  assert.deepEqual([save.passives.mage, save.active.mage], [[], 'pluie']);
  save.xp = 160;
  P.togglePassive(save, 'mage', 'barriere');
  P.togglePassive(save, 'mage', 'givre');
  P.chooseActive(save, 'mage', 'nova');
  assert.deepEqual([save.passives.mage, save.active.mage], [['barriere'], 'nova'], 'un seul emplacement');
  const run = P.runFor(save, 0);
  assert.deepEqual([run.actives.mage, run.perks.mage.armor], ['nova', 0.2]);
});

test('en combat : la nova gèle, la renaissance relève, le second souffle sauve', () => {
  const save = full();
  save.xp = 520;
  P.chooseActive(save, 'mage', 'nova');
  P.chooseActive(save, 'pretresse', 'renaissance');
  for (const id of ['rempart', 'rempart', 'rempart', 'acier', 'acier', 'acier', 'indomptable']) P.learn(save, 'gardien', id);
  const s = createState(P.runFor(save, 0));
  while (s.phase !== 'fight') step(s, 1 / 60);
  const hero = (k: string) => s.units.find(u => u.kind === k)!;
  assert.equal(useSkill(s, 'mage'), true);
  const foe = s.units.find(u => !u.hero)!, x = foe.x;
  step(s, 0.5);
  assert.equal(foe.x, x, 'immobilisé');
  hero('rodeuse').hp = 0;
  useSkill(s, 'pretresse');
  assert.ok(hero('rodeuse').hp > 0);
  const guard = hero('gardien');
  hero('pretresse').hp = 0;
  hero('mage').hp = 0;
  hero('rodeuse').hp = 0;
  guard.hp = 1;
  s.taunt = 20;
  for (let i = 0; i < 600 && !guard.saved; i++) step(s, 1 / 60);
  assert.ok(guard.saved && guard.hp > 0);
});

test('forge et équipement', () => {
  const save = full();
  save.gold = 1000; save.xp = 500;
  assert.equal(P.craft(save, 'epee2'), false, 'forge trop petite');
  assert.equal(P.craft(save, 'epee1'), true);
  assert.equal(P.upgradeForge(save), true);
  assert.equal(P.craft(save, 'epee2'), true);
  const [a, b] = save.items;
  P.equip(save, 'gardien', a.uid);
  P.equip(save, 'gardien', b.uid);
  assert.deepEqual([a.by, b.by], [null, 'gardien']);
  P.equip(save, 'voleuse', b.uid);
  assert.equal(b.by, 'voleuse');
});

test('taverne : recruter puis composer le groupe de quatre', () => {
  const save = full();
  assert.equal(P.recruit(save, 'barbare'), false);
  save.gold = 300; save.xp = 60;
  assert.equal(P.recruit(save, 'barbare'), true);
  P.toggleParty(save, 'barbare');
  assert.equal(save.party.includes('barbare'), false, 'groupe complet');
  P.toggleParty(save, 'mage');
  P.toggleParty(save, 'barbare');
  assert.deepEqual(save.party, ['gardien', 'pretresse', 'rodeuse', 'barbare']);
  const s = createState(P.runFor(save, 0));
  assert.deepEqual(s.units.filter(u => u.hero).map(u => u.kind), save.party);
  while (s.phase !== 'fight') step(s, 1 / 60);
  assert.equal(useSkill(s, 'barbare'), false, 'aucun ennemi à portée');
  assert.equal(useSkill(s, 'mage'), false, 'absent du groupe');
});

test('un groupe avec les recrues peut gagner le premier donjon', () => {
  const save = full();
  save.recruited.push('barbare', 'voleuse');
  save.party = ['gardien', 'pretresse', 'barbare', 'voleuse'];
  save.xp = 60;
  const s = createState(P.runFor(save, 0));
  for (let i = 0; i < 60 * 600 && s.status === 'playing'; i++) {
    if (i % 30 === 0) { bot(s); useSkill(s, 'barbare'); useSkill(s, 'voleuse'); }
    step(s, 1 / 60);
  }
  assert.equal(s.status, 'won');
});

test('chaque classe n’utilise que son type d’arme', () => {
  const save = full();
  save.items.push({ uid: 1, id: 'epee1', by: null, plus: 0 }, { uid: 2, id: 'baton1', by: null, plus: 0 });
  P.equip(save, 'rodeuse', 1);
  P.equip(save, 'mage', 1);
  assert.equal(save.items[0].by, null);
  P.equip(save, 'mage', 2);
  assert.equal(save.items[1].by, 'mage');
  P.equip(save, 'voleuse', 1);
  assert.equal(save.items[0].by, 'voleuse');
});

test('les anciennes armes prennent le type de leur porteur', () => {
  const old = { v: 1, items: [{ uid: 1, id: 'arme2', by: 'mage' }, { uid: 2, id: 'arme1', by: null }, { uid: 3, id: 'croc', by: 'rodeuse' }] };
  const save = P.parseSave(JSON.stringify(old));
  assert.deepEqual(save.items.map(i => [i.id, i.by]), [['baton2', 'mage'], ['epee1', null], ['croc', null]]);
});

test('une sauvegarde incomplète ou abîmée se relit', () => {
  assert.equal(P.parseSave('{{').gold, 0);
  const s = P.parseSave('{"gold":42,"talents":{"mage":["brasier","ancien","cristal"]},"items":[{"uid":1,"id":"disparu","by":null}]}');
  assert.equal(s.gold, 42);
  assert.deepEqual(s.talents.gardien, []);
  assert.deepEqual(s.talents.mage, ['brasier'], 'talents inconnus ou orphelins écartés');
  assert.deepEqual(s.items, []);
});

test('équilibre : le premier donjon se gagne en jouant, le second demande de progresser', () => {
  // L'armée qu'on a à ce moment-là : deux combattants au premier boss, trois sur la 2e carte.
  const duo = full();
  duo.party = ['gardien', 'pretresse'];
  duo.xp = 420;
  assert.equal(play(duo, 0).status, 'won');
  assert.equal(play(duo, 0, false).status, 'lost');
  const trio = full();
  trio.party = ['gardien', 'pretresse', 'mage'];
  assert.equal(play(trio, 1).status, 'lost');
  const strong = full();
  strong.xp = 1500;
  for (const h of P.HEROES) {
    for (const branch of P.TREES[h]) for (const n of branch.nodes) for (let r = 0; r < 3; r++) P.learn(strong, h, n.id);
    for (const p of P.PASSIVES[h]) P.togglePassive(strong, h, p.id);
  }
  P.HEROES.forEach((h, i) => {
    strong.items.push({ uid: i * 2 + 1, id: `${P.familyOf(h)}2`, by: h, plus: 0 }, { uid: i * 2 + 2, id: 'torse2', by: h, plus: 0 });
  });
  assert.equal(play(strong, 1).status, 'won');
});

test('niveaux : un à la fois, étoiles gardées, trésor au dernier', () => {
  const save = full();
  save.cleared = [];
  assert.equal(P.levelUnlocked(save, 0, 1), false);
  assert.equal(P.reward(save, 0, 3, true, 0, 2, 1000).item, null);
  P.reward(save, 0, 3, true, 0, 1, 2000);
  assert.equal(P.starsOf(save, 0, 0), 2, 'la meilleure note reste');
  assert.equal(P.levelUnlocked(save, 0, 1), true);
  assert.deepEqual(P.nextLevel(save), { chapter: 0, level: 1 });
  assert.equal(P.reward(save, 0, 4, true, BOSS_LEVEL, 3, 3000).item, 'croc');
});

test('or au repos : après une victoire, plafonné à huit heures', () => {
  const save = full(), hour = 3600000;
  assert.equal(P.idleGold(save, hour), 0);
  P.reward(save, 0, 3, true, 0, 1, hour);
  assert.equal(P.idleGold(save, 3 * hour), 2 * P.idleRate(save));
  assert.equal(P.idleGold(save, 100 * hour), 8 * P.idleRate(save));
  const before = save.gold;
  P.collectIdle(save, 100 * hour);
  assert.equal(save.gold, before + 8 * P.idleRate(save));
  assert.equal(P.idleGold(save, 100 * hour), 0);
});

test('en mode Auto, chaque niveau du premier chapitre se gagne ; un bonus attend un choix', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const s = createState({ ...P.runFor(full(), 0, level), rogue: true }, 7);
    let offers = 0;
    for (let i = 0; i < 60 * 600 && s.status === 'playing'; i++) {
      if (s.offer.length) {
        const x = s.units[0].x;
        step(s, 1 / 60);
        assert.equal(s.units[0].x, x, 'le voyage attend');
        chooseBoon(s, s.offer[0]);
        offers++;
      }
      if (i % 24 === 0) autoplay(s);
      step(s, 1 / 60);
    }
    console.log(`niveau ${level + 1} : ${s.status}, ${Math.round(s.time / s.waves.length)} s/salle, ${s.downs} tombé(s)`);
    assert.equal(s.status, 'won', `niveau ${level + 1}`);
    assert.equal(offers, s.waves.length - 1);
  }
});

test('enchaînement : niveau suivant, puis chapitre suivant, puis fin', () => {
  const save = full();
  P.reward(save, 0, 3, true, 0);
  assert.deepEqual(P.following(save, 0, 0), { chapter: 0, level: 1 });
  P.reward(save, 0, 4, true, BOSS_LEVEL);
  assert.deepEqual(P.following(save, 0, BOSS_LEVEL), { chapter: 1, level: 0 });
  assert.equal(P.following(save, 1, BOSS_LEVEL), null);
});

test('quêtes du jour : progrès, récompense unique, remise à zéro le lendemain', () => {
  const save = full();
  P.refreshQuests(save, '2026-01-01');
  for (let i = 0; i < 3; i++) P.reward(save, 0, 3, true, 0);
  const gold = save.gold;
  assert.equal(P.claimQuest(save, 'win'), 150);
  assert.equal(P.claimQuest(save, 'win'), 0);
  assert.equal(save.gold, gold + 150);
  assert.equal(P.claimQuest(save, 'craft'), 0, 'pas encore faite');
  P.refreshQuests(save, '2026-01-02');
  assert.deepEqual(save.quests, { day: '2026-01-02', done: {}, claimed: [] });
});

test('boss : un légendaire de classe par victoire, réservé à son héros', () => {
  const save = full();
  const got = Array.from({ length: 12 }, () => P.reward(save, 0, 4, true).legend);
  assert.equal(got[0], 'l_gardien1', 'le groupe parti est servi en premier');
  assert.equal(new Set(got.slice(0, 11)).size, 11, 'six pièces de classe et cinq bijoux de race');
  assert.equal(got[11], null, 'plus rien à trouver');
  assert.ok(P.canWear('gardien', 'l_gardien1') && !P.canWear('barbare', 'l_gardien1'));
  assert.equal(P.reward(save, 0, 2, false).legend, null);
});

test('passifs légendaires : ils comptent en combat', () => {
  const save = full();
  P.reward(save, 0, 4, true);
  P.equip(save, 'gardien', save.items.find(o => o.id === 'l_gardien1')!.uid);
  assert.equal(P.runFor(save, 0).perks.gardien.aura, 0.12);
});

test('résurrection : le premier héros tombé de la salle se relève', () => {
  const run = baseRun(0);
  run.perks.pretresse.revive = 0.5;
  const s = createState(run);
  while (s.phase !== 'fight') step(s, 0.1);
  // Une seule brute, qui frappe au plus près : le gardien, isolé devant elle.
  const victim = s.units.find(u => u.kind === 'gardien')!, foe = s.units.find(u => !u.hero)!;
  s.units = s.units.filter(u => u.hero || u === foe);
  foe.kind = 'brute';
  s.stats.brute.damage = 99999;
  Object.assign(victim, { x: 3, z: 0 });
  Object.assign(foe, { x: 4, z: 0, timer: 0 });
  step(s, 0.02);
  assert.equal(victim.hp, Math.round(s.stats.gardien.hp * 0.5), 'relevé à moitié de sa vie');
  assert.equal(s.downs, 0);
  Object.assign(foe, { x: victim.x + 1, z: victim.z, timer: 0 });
  step(s, 0.02);
  assert.equal(victim.hp, 0, 'une seule fois par salle');
});

test('classes : les objets passent d’un personnage à l’autre de même classe', () => {
  const save = full();
  save.recruited.push('paladin');
  P.reward(save, 0, 4, true);
  const uid = save.items.find(o => o.id === 'l_gardien1')!.uid;
  P.equip(save, 'paladin', uid);
  assert.equal(save.items.find(o => o.uid === uid)!.by, 'paladin');
  P.equip(save, 'gardien', uid);
  assert.equal(save.items.find(o => o.uid === uid)!.by, 'gardien');
  assert.ok(!P.canWear('necro', 'l_gardien1') && P.canWear('necro', 'l_mage1'));
});

test('farming : collection complète, le boss renforce les légendaires', () => {
  const save = full();
  for (let i = 0; i < 11; i++) P.reward(save, 0, 4, true);
  const r = P.reward(save, 0, 4, true);
  assert.equal(save.items.find(o => o.id === r.forged)!.plus, 1);
});

test('compétences : identifiants uniques, un effet connu pour chacune', () => {
  const ids = P.HEROES.flatMap(h => [...ACTIVES[h].map(a => a.id), ...P.PASSIVES[h].map(p => p.id), ...P.TREES[h].flatMap(b => b.nodes.map(n => n.id))]);
  assert.equal(new Set(ids).size, ids.length, 'un identifiant est partagé');
  for (const h of P.HEROES) for (const a of ACTIVES[h]) {
    const run = baseRun(0, [h]);
    run.actives[h] = a.id;
    run.power[h] = { skill: a.power, cooldown: a.cooldown };
    const s = createState(run);
    while (s.phase !== 'fight') step(s, 0.1);
    const hero = s.units.find(u => u.hero)!;
    const foe = s.units.find(u => !u.hero)!;
    Object.assign(foe, { x: hero.x + 1, z: hero.z });
    hero.hp -= 30;
    const hurt = JSON.stringify([s.units.map(u => [u.hp, u.stun]), s.taunt, s.shield, s.rally, s.bloom]);
    assert.ok(useSkill(s, h), `${h} ${a.id} refuse`);
    assert.notEqual(JSON.stringify([s.units.map(u => [u.hp, u.stun]), s.taunt, s.shield, s.rally, s.bloom]), hurt, `${h} ${a.id} sans effet`);
  }
});

test('races : bijoux réservés à la race, passif toujours actif', () => {
  assert.ok(P.canWear('mage', 'anneau1_humain') && P.canWear('gardien', 'anneau1_humain'));
  assert.ok(!P.canWear('barbare', 'anneau1_humain') && P.canWear('necro', 'anneau1_orc'));
  const save = full();
  assert.equal(P.modsFor(save, 'paladin').armor, 0.12);
  assert.equal(P.modsFor(save, 'chasseur').cooldown, -0.12);
  assert.equal(P.modsFor(save, 'gardien').power, 0.15);
  const old = P.parseSave(JSON.stringify({ v: 1, items: [{ uid: 1, id: 'anneau2', by: 'mage' }, { uid: 2, id: 'bague', by: null }] }));
  assert.deepEqual(old.items.map(i => i.id), ['anneau2_humain', 'anneau1_humain']);
});

test('héros commandant : rallié, passifs pour toute l’armée, ultime quand la jauge est pleine', () => {
  const save = full();
  assert.equal(P.runFor(save, 0).ultimate!.id, 'jugement_royal');
  P.lead(save, 'grom');
  assert.equal(save.commander, 'aldara', 'pas encore rallié');
  Object.assign(save, { gold: 2000, xp: 1500 });
  const before = P.runFor(save, 0).stats.gardien.damage;
  assert.ok(P.rally(save, 'grom'));
  P.lead(save, 'grom');
  P.chooseDoctrine(save, 'grom', 'brutalite');
  const run = P.runFor(save, 0);
  assert.ok(run.stats.gardien.damage > before);
  assert.equal(run.perks.mage.crit >= 0.1, true);
  const s = createState(run);
  while (s.phase !== 'fight') step(s, 0.1);
  assert.equal(useUltimate(s), false, 'jauge vide');
  s.charge = 100;
  assert.ok(useUltimate(s));
  assert.equal(s.charge, 0);
  assert.ok(s.rally > 0);
});

test('armée : seul au départ, puis la soigneuse, un 3e sur la carte 2 et un 4e au choix devant son boss', () => {
  const save = P.newSave();
  assert.deepEqual(save.party, ['gardien']);
  assert.deepEqual(P.reward(save, 0, 3, true, 0).joined, ['pretresse']);
  assert.deepEqual(save.party, ['gardien', 'pretresse']);
  for (const level of [1, 2, 3]) P.reward(save, 0, 3, true, level);
  assert.equal(save.party.length, 2);
  assert.deepEqual(P.reward(save, 0, 4, true, 4).joined, ['mage']);
  assert.equal(save.party.length, 3);
  for (const level of [0, 1, 2]) P.reward(save, 1, 3, true, level);
  assert.equal(P.freePick(save), false);
  assert.equal(P.reward(save, 1, 4, true, 3).choice, true);
  const gold = save.gold;
  assert.ok(P.recruit(save, 'voleuse'));
  assert.equal(save.gold, gold, 'offert');
  assert.equal(save.party.length, 4);
  assert.equal(P.freePick(save), false);
  assert.deepEqual(P.parseSave(JSON.stringify(save)).party, save.party);
});
