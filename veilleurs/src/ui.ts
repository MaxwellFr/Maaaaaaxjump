// Écrans hors combat : carte des donjons, héros, forge et butin.
import { ACTIVES, ALT_LEVEL, DUNGEONS, STATS } from './config.ts';
import type { HeroKind } from './config.ts';
import { ICONS, RARITY, svg, tile } from './icons.ts';
import * as P from './progress.ts';
import type { Preview } from './preview.ts';

export interface Actions {
  close(): void;
  start(dungeon: number): void;
  changed(): void;          // la sauvegarde a été modifiée
}

const $ = (id: string) => document.getElementById(id)!;
const short: Record<HeroKind, string> = { gardien: 'Aldric', pretresse: 'Ysolde', mage: 'Orwen', rodeuse: 'Lyra', barbare: 'Brakka', voleuse: 'Nyx' };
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
const itemTile = (o: P.Owned, attrs: string, cls = '') => tile(P.item(o.id).glyph, colorOf(o.id), o.plus ? `+${o.plus}` : '', attrs, cls);

function open(title: string, body: string, actions: Actions, onClick: (key: string, value: string) => void, closeLabel = 'Retour', head = '') {
  const screen = $('screen');
  const scrollers = () => [...screen.querySelectorAll('.body, .lists, .detail, .skillbook')];
  const scroll = scrollers().map(el => el.scrollTop);
  const same = screen.dataset.title === title;
  screen.dataset.title = title;
  screen.hidden = false;
  screen.innerHTML = `<header><h2>${title}</h2>${head}<button data-close>${closeLabel}</button></header><div class="body">${body}</div>`;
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
  $('screen').hidden = true;
  $('screen').dataset.title = '';
}

export function showMap(save: P.Save, actions: Actions) {
  const cards = DUNGEONS.map((d, i) => {
    const open = P.unlocked(save, i);
    const loot = P.item(d.unique);
    return `<article class="card ${open ? '' : 'locked'}">
      <h3>${d.name}</h3>
      <p>${open ? d.intro : `Termine « ${DUNGEONS[i - 1].name} » pour l’ouvrir.`}</p>
      <p class="dim">Niveau conseillé ${d.level}${save.cleared.includes(i) ? ' · terminé ✓' : ` · butin : ${loot.name}`}</p>
      <button data-start="${i}" ${open ? '' : 'disabled'}>${open ? 'Partir' : 'Verrouillé'}</button>
    </article>`;
  }).join('');
  const team = `<div class="team"><span>Ton groupe</span>${save.party.map(face).join('')}<em class="dim">à modifier à la taverne</em></div>`;
  open('Portail des donjons', `${team}<div class="cards">${cards}</div>`, actions, (_, value) => actions.start(Number(value)));
}

// Vrai s'il reste quelque chose à attribuer à ce héros.
export const pending = (save: P.Save, h: HeroKind) =>
  (P.freePoints(save, h) > 0 && P.TREES[h].some(b => b.nodes.some(n => P.canLearn(save, h, n.id)))) || save.passives[h].length < P.passiveSlots(save);

const recruitLabel = (save: P.Save, h: HeroKind) =>
  P.playerLevel(save) < P.RECRUITS[h]!.level ? `Niveau ${P.RECRUITS[h]!.level} requis` : `Recruter · ${P.RECRUITS[h]!.gold} or`;

const action = (label: string, attrs: string, off = false) => `<button class="act" ${attrs} ${off ? 'disabled' : ''}>${label}</button>`;

function equipmentTab(save: P.Save) {
  const worn = (s: P.Slot) => save.items.find(o => o.by === hero && P.item(o.id).slot === s);
  const column = (list: P.Slot[]) => `<div class="column">${list.map(s => {
    const o = worn(s), attrs = `data-slot="${s}" aria-label="${P.SLOTS[s]}"`, cls = s === slot ? 'on' : '';
    return o ? itemTile(o, attrs, cls) : tile(s === 'arme' ? P.familyOf(hero) : s, '#46425f', '', attrs, `empty ${cls}`);
  }).join('')}</div>`;

  const bag = save.items.filter(o => P.item(o.id).slot === slot && P.canWear(hero, o.id));
  const shown = bag.find(o => o.uid === picked) ?? worn(slot) ?? bag[0];
  let card = `<p class="dim">Aucun objet. Va à la forge.</p>`;
  if (shown) {
    const it = P.item(shown.id), mine = shown.by === hero, max = shown.plus >= P.maxPlus(save);
    const cost = P.enhanceCost(shown);
    card = `<div class="head">${itemTile(shown, '')}<div><b style="color:${colorOf(shown.id)}">${it.name}</b>
        <small>${shown.by && !mine ? `porté par ${short[shown.by]}` : P.SLOTS[it.slot]}</small></div></div>
      <p>${P.describe(P.itemMods(shown.id, shown.plus))}</p>
      ${max ? '' : `<p class="next">+${shown.plus + 1} : ${P.describe(P.itemMods(shown.id, shown.plus + 1))}</p>`}
      ${action(mine ? 'Retirer' : 'Équiper', `data-equip="${shown.uid}"`)}
      ${action(max ? `+${shown.plus} : maximum` : `Améliorer · ${cost} or`, `data-enhance="${shown.uid}"`, max || save.gold < cost)}`;
  }
  const others = bag.map(o => itemTile(o, `data-pick="${o.uid}"`, `${o === shown ? 'on' : ''} ${o.by === hero ? 'worn' : ''}`)).join('');
  const st = P.runFor(save, 0).stats[hero];
  return `<div class="doll">${column(LEFT)}
    <div class="stand"><div id="model"></div><p>${svg('vigueur')}${st.hp}${svg('brute')}${st.damage}${st.heal ? `${svg('grace')}${st.heal}` : ''}</p></div>
    ${column(RIGHT)}
    <div class="detail"><h4>${P.SLOTS[slot]}</h4><div class="bag">${others}</div>${card}</div></div>`;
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
      <p class="dim">${points} point${points > 1 ? 's' : ''} à placer</p>
      ${save.talents[hero].length ? '<button class="small" data-reset="1">Tout redistribuer</button>' : ''}</div></div>`;
}

const UNITS: Record<string, string> = { provocation: 's', bouclier: 's', cri: 's', lumiere: 'de soin', renaissance: 'de soin' };

function skillsTab(save: P.Save) {
  const level = P.heroLevel(save), slots = P.passiveSlots(save), worn = save.passives[hero], color = ICONS[hero].color;
  const actives = ACTIVES[hero], passives = P.PASSIVES[hero];
  const chosen = skill && [...actives, ...passives].some(x => x.id === skill) ? skill : save.active[hero];
  const card = (id: string, cls: string) => {
    const open = P.skillUnlocked(save, hero, id);
    return tile(id, color, open ? `${P.skillLevel(save, id)}` : '', `data-skill="${id}"`,
      `${cls} ${id === chosen ? 'on' : ''} ${open ? '' : 'closed'}`);
  };
  const equipped = [card(save.active[hero], 'big round'),
    ...[0, 1].map(i => worn[i] ? card(worn[i], '') : tile(i < slots ? 'up' : 'lock', '#46425f', i < slots ? '' : `niv.${P.PASSIVE_LEVELS[i]}`, '', 'empty'))].join('');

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
      <h4>Équipées <small class="dim">le gros bouton s’active en combat</small></h4><div class="row-tiles">${equipped}</div>
      <h4>Principales</h4><div class="row-tiles">${actives.map(a => card(a.id, 'round')).join('')}</div>
      <h4>Passives <small class="dim">${worn.length}/${slots}</small></h4><div class="row-tiles">${passives.map(p => card(p.id, '')).join('')}</div>
    </div>
    <div class="detail"><div class="head">${tile(chosen, color, '', '', active ? 'round' : '')}<div><b>${(active ?? passive)!.name}</b>
        <small>${active ? `Principale · ${active.cooldown} s` : 'Passive'} · niveau ${lvl}</small></div></div>
      ${active ? `<p>${active.help}</p>` : ''}
      <p>${effect(lvl)}</p>
      ${max ? '' : `<p class="next">Niveau ${lvl + 1} : ${effect(lvl + 1)}</p>`}
      ${open ? equip : `<p class="dim">Disponible au niveau ${active ? ALT_LEVEL : P.PASSIVE_LEVELS[0]}.</p>`}
      ${open ? action(max ? 'Niveau maximum' : `Améliorer · ${cost} or`, `data-upskill="${chosen}"`, max || save.gold < cost) : ''}</div></div>`;
}

export function showHeroes(save: P.Save, actions: Actions) {
  const owned = save.recruited.includes(hero);
  const level = P.heroLevel(save), next = P.HERO_LEVELS[level], previous = P.HERO_LEVELS[level - 1];
  const heroes = P.HEROES.map(h => {
    const has = save.recruited.includes(h);
    return `<button class="tab ${h === hero ? 'on' : ''} ${has ? '' : 'locked'}" data-hero="${h}">
      ${face(h)}<small>${has ? short[h] : '🔒'}</small>${has && pending(save, h) ? '<u></u>' : ''}</button>`;
  }).join('');

  const tabs = ([['equipement', 'Équipement'], ['arbre', 'Talents'], ['competences', 'Compétences']] as [Tab, string][])
    .map(([id, label]) => `<button class="${id === tab ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('');
  const panel = owned
    ? `<div class="subtabs"><span><b>${STATS[hero].name}</b><small>Niv. ${level}${next ? ` · ${save.xp - previous}/${next - previous} XP` : ''}</small></span>${tabs}</div>
       <div class="lists">${tab === 'equipement' ? equipmentTab(save) : tab === 'arbre' ? treeTab(save) : skillsTab(save)}</div>`
    : `<div class="split"><div class="stand"><div id="model"></div></div>
        <div class="lists"><h4>${STATS[hero].name}</h4><p>${P.ROLES[hero]}</p>
          <div class="row-tiles">${ACTIVES[hero].map(a => tile(a.id, ICONS[hero].color, '', '', 'round')).join('')}${P.PASSIVES[hero].map(p => tile(p.id, ICONS[hero].color)).join('')}</div>
          <p class="dim">Il te faut ${P.RECRUITS[hero]!.gold} or et le niveau ${P.RECRUITS[hero]!.level}.</p>
          ${action(recruitLabel(save, hero), `data-recruit="${hero}"`, !P.canRecruit(save, hero))}</div></div>`;

  open('Héros', panel, actions, (key, value) => {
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

export function showTavern(save: P.Save, actions: Actions) {
  const cards = P.HEROES.map(h => {
    const owned = save.recruited.includes(h), inParty = save.party.includes(h);
    let button: string;
    if (!owned) {
      button = `<button data-recruit="${h}" ${P.canRecruit(save, h) ? '' : 'disabled'}>${recruitLabel(save, h)}</button>`;
    } else if (inParty) {
      button = `<button class="out" data-toggle="${h}" ${save.party.length > 1 ? '' : 'disabled'}>Retirer du groupe</button>`;
    } else {
      button = `<button data-toggle="${h}" ${save.party.length < 4 ? '' : 'disabled'}>${save.party.length < 4 ? 'Ajouter au groupe' : 'Groupe complet'}</button>`;
    }
    return `<article class="card hero ${owned ? '' : 'locked'} ${inParty ? 'on' : ''}">
      ${face(h)}<h3>${STATS[h].name}</h3><p class="dim">${P.ROLES[h]}</p>
      <p class="dim">${P.activeOf(save, h).name}${owned ? '' : ' · à débloquer'}</p>${button}</article>`;
  }).join('');
  open('Taverne', `<p><b>${save.gold} or</b> · Groupe ${save.party.length}/4</p><div class="roster">${cards}</div>`,
    actions, (key, value) => {
      if (key === 'recruit') P.recruit(save, value as HeroKind);
      if (key === 'toggle') P.toggleParty(save, value as HeroKind);
      actions.changed();
      showTavern(save, actions);
    });
}

export function showForge(save: P.Save, actions: Actions) {
  const next = P.FORGE_UPGRADES.find(u => u.level === save.forge + 1);
  const shelf = (title: string, list: P.Item[]) => `<div class="shelf"><h4>${title}</h4><div class="row-tiles">${list.filter(i => i.cost).map(i =>
    tile(i.glyph, RARITY[i.tier - 1], '', `data-plan="${i.id}" aria-label="${i.name}"`, `${i.id === blueprint ? 'on' : ''} ${i.forge! > save.forge ? 'closed' : ''}`)).join('')}</div></div>`;
  const shelves = (Object.keys(P.FAMILIES) as P.Family[]).map(f =>
    shelf(`${P.FAMILIES[f].label} ${P.FAMILIES[f].users.filter(h => save.recruited.includes(h)).map(face).join('')}`, P.ITEMS.filter(i => i.family === f))).join('')
    + (Object.keys(P.SLOTS) as P.Slot[]).filter(s => s !== 'arme').map(s => shelf(P.SLOTS[s], P.ITEMS.filter(i => i.slot === s))).join('');

  const it = P.item(blueprint), locked = it.forge! > save.forge;
  const count = save.items.filter(o => o.id === it.id).length;
  const upgrade = next
    ? action(P.playerLevel(save) < next.player ? `Forge ${next.level} : niveau ${next.player}` : `Forge ${next.level} · ${next.cost} or`,
      'data-upgrade="1"', save.gold < next.cost || P.playerLevel(save) < next.player)
    : '<p class="dim">Forge au maximum.</p>';
  open(`Forge · niveau ${save.forge}`, `<div class="split"><div class="lists"><div class="shelves">${shelves}</div></div>
    <div class="detail"><p class="gold">${save.gold} or</p>
      <div class="head">${tile(it.glyph, RARITY[it.tier - 1])}<div><b style="color:${RARITY[it.tier - 1]}">${it.name}</b>
        <small>${P.SLOTS[it.slot]}${count ? ` · tu en as ${count}` : ''}</small></div></div>
      <p>${P.describe(it.mods)}</p>
      ${action(locked ? `Forge niveau ${it.forge}` : `Fabriquer · ${it.cost} or`, `data-craft="${it.id}"`, locked || save.gold < it.cost!)}
      <p class="dim">Objets améliorables jusqu’à +${P.maxPlus(save)}.</p>${upgrade}</div></div>`,
    actions, (key, value) => {
      if (key === 'plan') blueprint = value;
      if (key === 'craft') P.craft(save, value);
      if (key === 'upgrade') P.upgradeForge(save);
      actions.changed();
      showForge(save, actions);
    });
}

export function showReward(won: boolean, dungeon: number, rooms: number, r: P.Reward, actions: Actions) {
  const lines = [
    `<p>Salles nettoyées : ${rooms} / ${DUNGEONS[dungeon].rooms.length}</p>`,
    `<p class="big">+${r.gold} or · +${r.xp} XP</p>`,
    r.item ? `<div class="loot">${tile(P.item(r.item).glyph, colorOf(r.item))}<b class="gold">${P.item(r.item).name}</b></div>` : '',
    r.heroLevel ? `<p class="gold">Tes héros passent niveau ${r.heroLevel} : des points de talent à placer !</p>` : '',
    r.playerLevel === P.UNLOCK.forge ? '<p class="gold">La forge est ouverte !</p>' : '',
  ].join('');
  open(won ? 'Victoire !' : 'Repli au village', `<div class="centre">${lines}</div>`, actions, () => {}, 'Au village');
}
