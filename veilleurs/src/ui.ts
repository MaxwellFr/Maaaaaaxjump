// Écrans hors combat : carte des donjons, héros, forge et butin.
import { ACTIVES, ALT_LEVEL, CLASS, CLASS_NAMES, RACE, RACE_NAMES, STATS } from './config.ts';
import type { HeroKind } from './config.ts';
import { ICONS, RARITY, RARITY_NAMES, svg, tile } from './icons.ts';
import * as P from './progress.ts';
import type { Preview } from './preview.ts';
import { CHOICE_LEVEL, COMMANDERS, commander } from './commanders.ts';
import type { CommanderId } from './commanders.ts';

export interface Actions {
  close(): void;
  go(where: P.Quest['go']): void;
  changed(): void;          // la sauvegarde a été modifiée
}

const $ = (id: string) => document.getElementById(id)!;
const short: Record<HeroKind, string> = { gardien: 'Aldric', pretresse: 'Ysolde', mage: 'Orwen', rodeuse: 'Lyra', barbare: 'Brakka', voleuse: 'Nyx', paladin: 'Ilse', druide: 'Aubin', necro: 'Sélène', chasseur: 'Kaël', berserk: 'Thorgar', duelliste: 'Vesper' };
let preview: Preview;
export const usePreview = (p: Preview) => (preview = p);
const face = (h: HeroKind) => `<img class="face" style="--hero:${ICONS[h].color}" src="${preview.portrait(h)}" alt="${short[h]}">`;
let hero: HeroKind = 'gardien';
type Tab = 'equipement' | 'arbre' | 'competences';
let tab: Tab = 'equipement';
let slot: P.Slot = 'arme';
let picked: number | null = null;      // objet du sac examiné
let talent = '';                       // talent examiné
let skill = '';                        // compétence examinée
let blueprint = 'epee1';               // objet examiné à la forge

// Disposition des emplacements autour du personnage.
const LEFT: P.Slot[] = ['casque', 'amulette', 'torse', 'gants'];
const RIGHT: P.Slot[] = ['ceinture', 'bottes', 'anneau', 'arme'];

const colorOf = (id: string) => RARITY[P.item(id).tier - 1];
const itemTile = (o: P.Owned, attrs: string, cls = '', named = false) =>
  tile(P.item(o.id).glyph, colorOf(o.id), o.plus ? `+${o.plus}` : '', attrs, cls, named ? RARITY_NAMES[P.item(o.id).tier - 1] : '');

function open(title: string, body: string, actions: Actions, onClick: (key: string, value: string) => void, closeLabel = 'Retour', head = '') {
  const screen = $('screen');
  screen.classList.remove('burst', 'defeat');
  const scrollers = () => [...screen.querySelectorAll('.body, .lists, .detail, .skillbook')];
  const scroll = scrollers().map(el => el.scrollTop);
  const same = screen.dataset.title === title;
  screen.dataset.title = title;
  screen.hidden = false;
  screen.innerHTML = `<header><h2>${title}</h2>${head}<button data-close aria-label="${closeLabel}">${closeLabel === 'Retour' ? '✕' : closeLabel}</button></header><div class="body">${body}</div>`;
  if (same) scrollers().forEach((el, i) => (el.scrollTop = scroll[i] ?? 0));
  screen.onclick = e => {
    const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!el || el.disabled) return;
    if (el.hasAttribute('data-close')) return actions.close();
    const [key, value] = Object.entries(el.dataset)[0] ?? [];
    if (key) onClick(key, value!);
  };
}

export function hide() {
  $('screen').classList.remove('burst', 'defeat');
  $('screen').hidden = true;
  $('screen').dataset.title = '';
}

// Vrai s'il reste quelque chose à attribuer à ce héros.
export const pending = (save: P.Save, h: HeroKind) =>
  (P.freePoints(save, h) > 0 && P.TREES[h].some(b => b.nodes.some(n => P.canLearn(save, h, n.id)))) || save.passives[h].length < P.passiveSlots(save);

const story: Partial<Record<HeroKind, string>> = { pretresse: 'Rejoint au niveau 1-2', mage: 'Rejoint à la carte 2' };
const recruitLabel = (save: P.Save, h: HeroKind) =>
  P.freePick(save) ? 'Choisir (offert)' : !P.RECRUITS[h] ? story[h]! : P.playerLevel(save) < P.RECRUITS[h]!.level ? `Niveau ${P.RECRUITS[h]!.level} requis` : `Recruter · ${P.RECRUITS[h]!.gold} or`;

const action = (label: string, attrs: string, off = false) => `<button class="act" ${attrs} ${off ? 'disabled' : ''}>${label}</button>`;

// Classe, race et passif de race d'un personnage.
const origin = (h: HeroKind) => `${CLASS_NAMES[CLASS[h]]} · ${RACE_NAMES[RACE[h]]}`;
const racial = (h: HeroKind) => `✦ ${P.RACIALS[RACE[h]].name} : ${P.describe(P.RACIALS[RACE[h]].mods)}`;

function equipmentTab(save: P.Save) {
  const worn = (s: P.Slot) => save.items.find(o => o.by === hero && P.item(o.id).slot === s);
  const column = (list: P.Slot[]) => `<div class="column">${list.map(s => {
    const o = worn(s), attrs = `data-slot="${s}" aria-label="${P.SLOTS[s]}"`, cls = s === slot ? 'on' : '';
    return o ? itemTile(o, attrs, cls) : tile(s === 'arme' ? P.familyOf(hero) : s, '#46425f', '', attrs, `empty ${cls}`);
  }).join('')}</div>`;

  const bag = save.items.filter(o => P.item(o.id).slot === slot && P.canWear(hero, o.id));
  const shown = bag.find(o => o.uid === picked) ?? worn(slot) ?? bag[0];
  let card = `<p class="dim">${P.SLOTS[slot]} : aucun objet. Va à la forge.</p>`;
  if (shown) {
    const it = P.item(shown.id), mine = shown.by === hero, max = shown.plus >= P.maxPlus(save);
    const cost = P.enhanceCost(shown);
    card = `<div class="head">${itemTile(shown, '')}<div><b style="color:${colorOf(shown.id)}">${it.name}</b>
        <small>${shown.by && !mine ? `porté par ${short[shown.by]}` : P.SLOTS[it.slot]}</small></div></div>
      ${it.power ? `<p class="gold">✦ ${it.power}</p>` : ''}
      <p>${P.describe(P.itemMods(shown.id, shown.plus))}</p>
      <div class="actions">${action(mine ? 'Retirer' : 'Équiper', `data-equip="${shown.uid}"`)}
      ${action(max ? `+${shown.plus} max` : `+${shown.plus + 1} · ${cost} or`, `data-enhance="${shown.uid}"`, max || save.gold < cost)}</div>`;
  }
  const others = bag.map(o => itemTile(o, `data-pick="${o.uid}"`, `${o === shown ? 'on' : ''} ${o.by === hero ? 'worn' : ''}`)).join('');
  const st = P.runFor(save, 0).stats[hero];
  return `<div class="doll">${column(LEFT)}
    <div class="stand"><div id="model"></div><p>${svg('vigueur')}${st.hp}${svg('brute')}${st.damage}${st.heal ? `${svg('grace')}${st.heal}` : ''}</p></div>
    ${column(RIGHT)}
    <div class="detail">${bag.length > 1 ? `<div class="bag">${others}</div>` : ''}${card}</div></div>`;
}

function treeTab(save: P.Save) {
  const points = P.freePoints(save, hero), trees = P.TREES[hero];
  const all = trees.flatMap(b => b.nodes.map((n, i) => ({ n, i, branch: b.name })));
  const chosen = all.find(x => x.n.id === talent) ?? all[0];
  const columns = trees.map(b => `<div class="branch"><h4>${b.name}</h4>${b.nodes.map((n, i) => {
    const rank = P.rankOf(save, hero, n.id), max = P.maxRank(i);
    const state = rank ? 'learned' : P.canLearn(save, hero, n.id) ? 'ready' : 'closed';
    const link = i ? `<i class="${P.rankOf(save, hero, b.nodes[i - 1].id) === P.maxRank(i - 1) ? 'lit' : ''}"></i>` : '';
    return `${link}<button class="hex ${state} ${n.id === chosen.n.id ? 'on' : ''}" data-talent="${n.id}" aria-label="${n.name}">
      <span style="--c:${ICONS[hero].color}">${svg(n.id)}</span><em>${rank}/${max}</em></button>`;
  }).join('')}</div>`).join('');

  const { n, i, branch } = chosen, rank = P.rankOf(save, hero, n.id), max = P.maxRank(i);
  const effect = (r: number) => P.describe(P.scaled(n.mods, r / max));
  const above = i ? trees.find(b => b.name === branch)!.nodes[i - 1] : null;
  const blocked = above && P.rankOf(save, hero, above.id) < P.maxRank(i - 1);
  return `<div class="split"><div class="tree">${columns}</div>
    <div class="detail"><div class="head">${tile(n.id, ICONS[hero].color)}<div><b>${n.name}</b><small>${branch} · rang ${rank}/${max}</small></div></div>
      ${rank ? `<p>${effect(rank)}</p>` : ''}
      ${rank < max ? `<p class="next">Rang ${rank + 1} : ${effect(rank + 1)}</p>` : ''}
      ${blocked ? `<p class="dim">Demande ${above!.name} au rang ${P.maxRank(i - 1)}.</p>` : ''}
      ${action(rank >= max ? 'Rang maximum' : 'Apprendre · 1 point', `data-learn="${n.id}"`, !P.canLearn(save, hero, n.id))}
      <div class="foot"><span class="dim">${points} point${points > 1 ? 's' : ''} libre${points > 1 ? 's' : ''}</span>
      ${save.talents[hero].length ? '<button class="small" data-reset="1">Réinitialiser</button>' : ''}</div></div></div>`;
}

const UNITS: Record<string, string> = { provocation: 's', bouclier: 's', cri: 's', lumiere: 'de soin', renaissance: 'de soin' };

function skillsTab(save: P.Save) {
  const level = P.heroLevel(save), slots = P.passiveSlots(save), worn = save.passives[hero], color = ICONS[hero].color;
  const actives = ACTIVES[hero], passives = P.PASSIVES[hero];
  const chosen = skill && [...actives, ...passives].some(x => x.id === skill) ? skill : save.active[hero];
  const card = (id: string, cls: string) => {
    const open = P.skillUnlocked(save, hero, id);
    const on = save.active[hero] === id || worn.includes(id);
    return tile(id, color, open ? `${P.skillLevel(save, id)}` : '', `data-skill="${id}"`,
      `big ${cls} ${id === chosen ? 'on' : ''} ${on ? 'worn' : ''} ${open ? '' : 'closed'}`);
  };

  const active = actives.find(a => a.id === chosen), passive = passives.find(p => p.id === chosen);
  const lvl = P.skillLevel(save, chosen), open = P.skillUnlocked(save, hero, chosen), max = lvl >= P.MAX_SKILL;
  const effect = (l: number) => active
    ? `${Math.round(P.runFor(save, 0).power[hero].skill && active.power * (1 + P.modsFor(save, hero).power) * P.activeBoost(l))} ${UNITS[active.id] ?? 'de dégâts'}`
    : P.describe(P.scaled(passive!.mods, P.passiveBoost(l)));
  const equippedNow = active ? save.active[hero] === chosen : worn.includes(chosen);
  const equip = active
    ? action(equippedNow ? 'Équipée ✓' : 'Équiper', `data-active="${chosen}"`, equippedNow || !open)
    : action(equippedNow ? 'Retirer' : worn.length < slots ? 'Équiper' : 'Emplacements pleins', `data-passive="${chosen}"`, !equippedNow && worn.length >= slots);
  const cost = P.skillCost(save, chosen);
  return `<div class="split"><div class="skillbook">
      <h4>Gros bouton <small class="dim">en combat</small></h4><div class="row-tiles">${actives.map(a => card(a.id, 'round')).join('')}</div>
      <h4>Passives <small class="dim">${worn.length}/${slots}</small></h4><div class="row-tiles">${passives.map(p => card(p.id, '')).join('')}</div>
    </div>
    <div class="detail"><div class="head">${tile(chosen, color, '', '', active ? 'round' : '')}<div><b>${(active ?? passive)!.name}</b>
        <small>${active ? `Principale · ${active.cooldown} s` : 'Passive'} · niveau ${lvl}</small></div></div>
      ${active ? `<p>${active.help}</p>` : ''}
      <p>${effect(lvl)}${max || effect(lvl + 1) === effect(lvl) ? '' : ` <span class="next">→ ${effect(lvl + 1)}</span>`}</p>
      ${open ? '' : `<p class="dim">Disponible au niveau ${active ? ALT_LEVEL : P.PASSIVE_LEVELS[0]}.</p>`}
      <div class="actions">${open ? equip + action(max ? 'Niveau max' : `Niv. ${lvl + 1} · ${cost} or`, `data-upskill="${chosen}"`, max || save.gold < cost) : ''}</div></div></div>`;
}

export function showHeroes(save: P.Save, actions: Actions) {
  const owned = save.recruited.includes(hero);
  const level = P.heroLevel(save), next = P.HERO_LEVELS[level], previous = P.HERO_LEVELS[level - 1];
  const heroes = P.HEROES.map(h => {
    const has = save.recruited.includes(h);
    return `<button class="tab ${h === hero ? 'on' : ''} ${has ? '' : 'locked'}" data-hero="${h}">
      ${face(h)}<small>${has ? short[h] : '🔒'}</small>${has && pending(save, h) ? '<u></u>' : ''}</button>`;
  }).join('');

  const tabs = ([['equipement', 'Équip.', 'torse'], ['arbre', 'Talents', 'etoile'], ['competences', 'Sorts', 'epee']] as [Tab, string, string][])
    .map(([id, label, glyph]) => `<button class="${id === tab ? 'on' : ''}" data-tab="${id}">${svg(glyph)}<span>${label}</span></button>`).join('');
  const panel = owned
    ? `<div class="sheet"><div class="rail">${tabs}</div>
       <div class="lists">${tab === 'equipement' ? equipmentTab(save) : tab === 'arbre' ? treeTab(save) : skillsTab(save)}</div></div>`
    : `<div class="split recruit"><div class="stand"><div id="model"></div></div>
        <div class="detail"><p class="gold">${P.ROLES[hero]}</p><p>${racial(hero)}</p>
          <div class="row-tiles">${ACTIVES[hero].map(a => tile(a.id, ICONS[hero].color, '', '', 'round')).join('')}${P.PASSIVES[hero].map(p => tile(p.id, ICONS[hero].color)).join('')}</div>
          <div class="actions">${action(recruitLabel(save, hero), `data-recruit="${hero}"`, !P.canRecruit(save, hero))}</div></div></div>`;
  const xp = owned && next ? ` · ${save.xp - previous}/${next - previous} XP` : '';
  const title = `${short[hero]}<small>${origin(hero)} · Niv. ${level}${xp}</small>`;

  open(title, panel, actions, (key, value) => {
    if (key === 'hero') { hero = value as HeroKind; picked = null; talent = ''; skill = ''; }
    if (key === 'tab') tab = value as Tab;
    if (key === 'slot') { slot = value as P.Slot; picked = null; }
    if (key === 'pick') picked = Number(value);
    if (key === 'talent') talent = value;
    if (key === 'skill') skill = value;
    if (key === 'learn') P.learn(save, hero, value);
    if (key === 'reset') P.resetTalents(save, hero);
    if (key === 'passive') P.togglePassive(save, hero, value);
    if (key === 'active') P.chooseActive(save, hero, value);
    if (key === 'upskill') P.upgradeSkill(save, hero, value);
    if (key === 'equip') { P.equip(save, hero, Number(value)); picked = Number(value); }
    if (key === 'enhance') { P.enhance(save, Number(value)); picked = Number(value); }
    if (key === 'recruit') P.recruit(save, value as HeroKind);
    actions.changed();
    showHeroes(save, actions);
  }, 'Retour', `<nav>${heroes}</nav>`);
  const holder = document.getElementById('model');
  if (holder) preview.show(holder, hero);
}

let guest: HeroKind = 'gardien';

export function showTavern(save: P.Save, actions: Actions) {
  const h = guest, owned = save.recruited.includes(h), inParty = save.party.includes(h);
  const faces = P.HEROES.map(x => `<button class="seat ${x === h ? 'on' : ''} ${save.recruited.includes(x) ? '' : 'locked'}" data-guest="${x}">${face(x)}<small>${short[x]}</small>${save.party.includes(x) ? '<u>✔</u>' : ''}</button>`).join('');
  const button = !owned
    ? action(recruitLabel(save, h), `data-recruit="${h}"`, !P.canRecruit(save, h))
    : inParty ? action('Retirer du groupe', `data-toggle="${h}"`, save.party.length <= 1)
      : action(save.party.length < P.partySize(save) ? 'Ajouter au groupe' : 'Groupe complet', `data-toggle="${h}"`, save.party.length >= P.partySize(save));
  open(`Taverne<small>${save.gold} or · Groupe ${save.party.length}/${P.partySize(save)}${P.freePick(save) ? ' · choisis ton 4e' : ''}</small>`, `<div class="split tavern"><div class="seats">${faces}</div>
    <div class="detail"><div class="head">${face(h)}<div><b>${STATS[h].name}</b><small>${origin(h)}</small></div></div>
      <p>${P.ROLES[h]}</p><p class="gold">${racial(h)}</p><p>✦ ${P.activeOf(save, h).name}</p>
      <div class="actions">${button}</div></div></div>`,
    actions, (key, value) => {
      if (key === 'guest') guest = value as HeroKind;
      if (key === 'recruit') P.recruit(save, value as HeroKind);
      if (key === 'toggle') P.toggleParty(save, value as HeroKind);
      actions.changed();
      showTavern(save, actions);
    });
}

let chief: CommanderId | null = null;

// Le héros qui commande l'armée : ses passifs et son ultime.
export function showCommanders(save: P.Save, actions: Actions) {
  const shown = commander(chief ?? save.commander);
  const owned = save.commanders.includes(shown.id), leading = save.commander === shown.id, level = P.heroLevel(save);
  const portrait = (id: CommanderId, color: string) => `<img class="face" style="--hero:${color}" src="${preview.portrait(id)}" alt="${commander(id).name}">`;
  const list = COMMANDERS.map(c => `<button class="tab ${c.id === shown.id ? 'on' : ''} ${save.commanders.includes(c.id) ? '' : 'locked'}" data-chief="${c.id}">${portrait(c.id, c.color)}<small>${save.commanders.includes(c.id) ? RACE_NAMES[c.race] : '🔒'}</small></button>`).join('');
  const doctrine = shown.choices.map(x => `<button class="row ${save.doctrine[shown.id] === x.id ? 'on' : ''}" data-doctrine="${x.id}" ${owned && level >= CHOICE_LEVEL ? '' : 'disabled'}><b>${x.name}</b><span>${x.text}</span></button>`).join('');
  const button = leading ? '<p class="ok">Commande l’armée ✔</p>'
    : owned ? `<button class="act green" data-lead="${shown.id}">Mener l’armée</button>`
    : `<button class="act" data-rally="${shown.id}" ${P.canRally(save, shown.id) ? '' : 'disabled'}>${P.playerLevel(save) < shown.level ? `Niveau ${shown.level} requis` : `Rallier · ${shown.gold} or`}</button>`;
  open(`Héros<small>${save.gold} or</small>`, `<div class="command">
      <div class="stand"><div id="model"></div></div>
      <div class="detail"><div><b class="name">${shown.name}</b><small>${shown.title}</small></div>
        <div class="ultimate">${tile(shown.ult.id, shown.color, '', '', 'big round')}<div><b>${shown.ult.name}</b><span>${shown.ult.text}</span></div></div>
        <p><b>${shown.passive.name}</b> · ${shown.passive.text}</p>
        <div class="actions">${button}</div></div>
      <div class="doctrine"><h4>Doctrine ${level < CHOICE_LEVEL ? `· niv. ${CHOICE_LEVEL}` : ''}</h4>${doctrine}</div></div>`,
    actions, (key, value) => {
      if (key === 'chief') chief = value as CommanderId;
      if (key === 'rally') P.rally(save, value as CommanderId);
      if (key === 'lead') P.lead(save, value as CommanderId);
      if (key === 'doctrine') P.chooseDoctrine(save, shown.id, value);
      actions.changed();
      showCommanders(save, actions);
    }, 'Retour', `<nav>${list}</nav>`);
  const holder = document.getElementById('model');
  if (holder) preview.show(holder, shown.id);
}

type Shelf = 'arme' | 'casque' | 'torse' | 'gants' | 'ceinture' | 'bottes' | 'bijoux';
const SHELVES: Shelf[] = ['arme', 'casque', 'torse', 'gants', 'ceinture', 'bottes', 'bijoux'];
let aisle: Shelf = 'arme';

export function showForge(save: P.Save, actions: Actions) {
  const next = P.FORGE_UPGRADES.find(u => u.level === save.forge + 1);
  const goods = (list: P.Item[]) => list.filter(i => i.cost).map(i =>
    tile(i.glyph, RARITY[i.tier - 1], '', `data-plan="${i.id}" aria-label="${i.name}"`, `${i.id === blueprint ? 'on' : ''} ${i.forge! > save.forge ? 'closed' : ''}`)).join('');
  const shelf = (title: string, list: P.Item[]) => `<div class="shelf"><h4>${title}</h4><div class="row-tiles">${goods(list)}</div></div>`;
  const inAisle = (i: P.Item) => (aisle === 'bijoux' ? i.slot === 'anneau' || i.slot === 'amulette' : i.slot === aisle);
  const shelves = aisle === 'arme'
    ? (Object.keys(P.FAMILIES) as P.Family[]).map(f => shelf(P.FAMILIES[f].label, P.ITEMS.filter(i => i.family === f))).join('')
    : aisle === 'bijoux' ? P.RACES.map(r => shelf(RACE_NAMES[r], P.ITEMS.filter(i => i.race === r))).join('')
    : `<div class="row-tiles wares">${goods(P.ITEMS.filter(inAisle))}</div>`;

  const it = inAisle(P.item(blueprint)) ? P.item(blueprint) : P.ITEMS.find(i => i.cost && inAisle(i))!;
  const locked = it.forge! > save.forge;
  const count = save.items.filter(o => o.id === it.id).length;
  const upgrade = next
    ? action(P.playerLevel(save) < next.player ? `Forge ${next.level} : niv. ${next.player}` : `Forge ${next.level} · ${next.cost} or`,
      'data-upgrade="1"', save.gold < next.cost || P.playerLevel(save) < next.player)
    : '';
  const icons = SHELVES.map(a => `<button class="tab cat ${a === aisle ? 'on' : ''}" data-aisle="${a}" aria-label="${a}">${svg(a === 'arme' ? 'epee' : a === 'bijoux' ? 'anneau' : a)}</button>`).join('');
  open(`Forge ${save.forge}<small>${save.gold} or</small>`, `<div class="split forge"><div class="lists">${shelves}</div>
    <div class="detail"><div class="head">${tile(it.glyph, RARITY[it.tier - 1])}<div><b style="color:${RARITY[it.tier - 1]}">${it.name}</b>
        <small>${P.SLOTS[it.slot]}${count ? ` · tu en as ${count}` : ''}</small></div></div>
      <p>${P.describe(it.mods)}</p>
      <div class="actions column">${action(locked ? `Forge niveau ${it.forge}` : `Fabriquer · ${it.cost} or`, `data-craft="${it.id}"`, locked || save.gold < it.cost!)}${upgrade}</div></div></div>`,
    actions, (key, value) => {
      if (key === 'aisle') aisle = value as Shelf;
      if (key === 'plan') blueprint = value;
      if (key === 'craft') P.craft(save, value);
      if (key === 'upgrade') P.upgradeForge(save);
      actions.changed();
      showForge(save, actions);
    }, 'Retour', `<nav>${icons}</nav>`);
}

export function showQuests(save: P.Save, actions: Actions) {
  const hours = Math.max(1, Math.ceil((new Date().setHours(24, 0, 0, 0) - Date.now()) / 3600000));
  const rows = P.QUESTS.map(q => {
    const done = P.questDone(save, q), claimed = save.quests.claimed.includes(q.id);
    const button = claimed ? '<span class="ok">Fait ✓</span>'
      : P.canClaim(save, q) ? `<button class="act green" data-claim="${q.id}">Obtenir</button>`
      : `<button class="act" data-goto="${q.go}">Y aller</button>`;
    return `<article class="quest ${claimed ? 'done' : ''}">${tile(q.glyph, '#3f5f96')}
      <div><b>${q.name}<small> · ${q.text}</small></b><span class="gauge"><i style="width:${(done / q.goal) * 100}%"></i><em>${done}/${q.goal}</em></span></div>
      <strong>${q.gold}${svg('piece')}</strong>${button}</article>`;
  }).join('');
  open(`Quêtes<small>nouvelles dans ${hours} h · ${save.gold} or</small>`, rows, actions, (key, value) => {
    if (key === 'goto') return actions.go(value as P.Quest['go']);
    P.claimQuest(save, value);
    actions.changed();
    showQuests(save, actions);
  });
}

// Les légendaires d'un chapitre : ce qu'on a déjà et ce qu'il reste à arracher au boss.
let trophy = '';

export function showLegends(save: P.Save, chapter: number, actions: Actions) {
  const all = P.legendsOf(chapter);
  const it = all.find(x => x.id === trophy) ?? all.find(x => P.owns(save, x.id)) ?? all[0];
  const has = P.owns(save, it.id);
  const tiles = all.map(x => tile(x.glyph, RARITY[3], '', `data-trophy="${x.id}" aria-label="${x.name}"`, `big ${x === it ? 'on' : ''} ${P.owns(save, x.id) ? 'worn' : 'closed'}`)).join('');
  open(`Butin ${chapter + 1}<small>bats le boss pour en gagner un</small>`, `<div class="split legends"><div class="lists"><div class="row-tiles">${tiles}</div></div>
    <div class="detail"><div class="head">${tile(it.glyph, RARITY[3])}<div><b>${it.name}</b><small>${it.cls ? CLASS_NAMES[it.cls] : RACE_NAMES[it.race!]} · ${P.SLOTS[it.slot]}</small></div></div>
      <p class="gold">✦ ${it.power}</p><p>${P.describe(it.mods)}</p><p class="ok">${has ? 'Obtenu ✓' : 'À trouver'}</p></div></div>`,
    actions, (key, value) => {
      if (key !== 'trophy') return;
      trophy = value;
      showLegends(save, chapter, actions);
    });
}

// Le butin se découvre un lot à la fois ; « Tout obtenir » saute au récapitulatif.
export function showReward(won: boolean, total: number, rooms: number, stars: number, r: P.Reward, actions: Actions, chain?: { label: string; now(): void }) {
  const loot = [
    ...r.joined.map(h => ({ title: `${short[h]} rejoint ton armée !`, art: face(h), value: short[h] })),
    r.choice ? { title: 'Un 4e combattant !', art: tile('casque', '#3a7bd5', '', '', 'huge round'), value: 'À choisir à la Taverne' } : null,
    ...[r.item, r.legend].map(id => {
      if (!id) return null;
      const it = P.item(id);
      return { title: it.name, art: tile(it.glyph, colorOf(id), '', '', 'huge', 'Légende'),
        value: it.power ? `✦ ${it.power}` : 'Nouvel objet', note: it.cls || it.race ? `${it.cls ? CLASS_NAMES[it.cls] : RACE_NAMES[it.race!]} · ${P.describe(it.mods)}` : P.describe(it.mods) };
    }),
    r.forged ? { title: 'Légendaire renforcé', art: tile(P.item(r.forged).glyph, RARITY[3], '+1', '', 'huge', 'Légende'), value: P.item(r.forged).name } : null,
    r.gold ? { title: 'Pièces d’or', art: tile('piece', '#d9981c', '', '', 'huge round'), value: `+${r.gold}` } : null,
    r.xp ? { title: 'Expérience des héros', art: tile('etoile', '#3f9a3a', '', '', 'huge'), value: `+${r.xp} XP` } : null,
    r.heroLevel ? { title: 'Niveau supérieur !', art: tile('niveau', '#3a7bd5', '', '', 'huge round'), value: `Niveau ${r.heroLevel}` } : null,
  ].filter(x => x !== null);
  const starRow = won ? `<p class="stars">${[0, 1, 2].map(i => `<i class="${i < stars ? 'on' : ''}">${svg('etoile')}</i>`).join('')}</p>` : '';
  let step = 0;

  function summary() {
    open(won ? 'Victoire !' : 'Repli', `<div class="centre">${starRow}
      <p>Salles nettoyées : ${rooms} / ${total}${r.playerLevel === P.UNLOCK.forge ? ' · <span class="gold">la forge est ouverte !</span>' : ''}</p>
      <div class="spoils">${loot.map(l => `<figure>${l.art}<figcaption>${l.value}</figcaption></figure>`).join('')}</div>
      ${chain ? `<p>${chain.label} dans <b id="countdown"></b> s</p><button class="act green" data-now="1">Y aller tout de suite</button>` : ''}</div>`,
      actions, () => chain?.now(), chain ? 'Arrêter' : 'Continuer');
    $('screen').classList.add(won ? 'burst' : 'defeat');
  }

  function reveal() {
    const l = loot[step];
    const screen = $('screen');
    screen.hidden = false;
    screen.dataset.title = 'butin';
    screen.classList.add('burst');
    screen.innerHTML = `<div class="reveal">${step === 0 ? starRow : ''}<h2>${l.title}</h2>${l.art}<p class="value">${l.value}</p>${'note' in l ? `<p class="note">${l.note}</p>` : ''}
      <button class="act green all">Tout obtenir</button><span class="hint">Touche pour continuer</span>
      <span class="left">Lots restants : <b>${loot.length - step - 1}</b></span></div>`;
    screen.onclick = e => {
      step = (e.target as Element).closest('.all') ? loot.length : step + 1;
      if (step < loot.length) reveal();
      else summary();
    };
  }

  // En mode Auto, on va droit au récapitulatif pour ne pas bloquer la série.
  if (chain || !loot.length) summary();
  else reveal();   // même une défaite découvre ce qui a été gagné
}
