// Écrans hors combat : carte des donjons, héros, forge et butin.
import { ACTIVES, ALT_LEVEL, DUNGEONS, STATS } from './config.ts';
import type { HeroKind } from './config.ts';
import { ART, ICONS } from './icons.ts';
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
const SLOTS: Record<P.Slot, string> = { arme: 'Arme', armure: 'Armure', bijou: 'Bijou' };

function open(title: string, body: string, actions: Actions, onClick: (key: string, value: string) => void, closeLabel = 'Retour', head = '') {
  const screen = $('screen');
  const scroll = screen.querySelector('.body, .lists')?.scrollTop ?? 0;
  const same = screen.dataset.title === title;
  screen.dataset.title = title;
  screen.hidden = false;
  screen.innerHTML = `<header><h2>${title}</h2>${head}<button data-close>${closeLabel}</button></header><div class="body">${body}</div>`;
  if (same) screen.querySelectorAll('.body, .lists').forEach(el => (el.scrollTop = scroll));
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
  P.freePoints(save, h) > 0 || save.passives[h].length < P.passiveSlots(save);

const recruitLabel = (save: P.Save, h: HeroKind) =>
  P.playerLevel(save) < P.RECRUITS[h]!.level ? `Niveau ${P.RECRUITS[h]!.level} requis` : `Recruter · ${P.RECRUITS[h]!.gold} or`;

const activeCard = (h: HeroKind, i: number, extra: string, attrs: string, cls: string) => {
  const a = ACTIVES[h][i];
  return `<button class="row power ${cls}" ${attrs}><i style="--hero:${ICONS[h].color}">${ART[a.id]}</i>
    <b>${a.name}</b><span>${a.help} Recharge ${a.cooldown} s.</span><em>${extra}</em></button>`;
};

function equipmentTab(save: P.Save) {
  const worn = (s: P.Slot) => save.items.find(o => o.by === hero && P.item(o.id).slot === s);
  const boxes = (Object.keys(SLOTS) as P.Slot[]).map(s => {
    const o = worn(s);
    return `<button class="slot ${s === slot ? 'on' : ''} ${o ? 'full' : ''}" data-slot="${s}"><small>${SLOTS[s]}</small>${o ? P.item(o.id).name : 'vide'}</button>`;
  }).join('');
  const list = save.items.filter(o => P.item(o.id).slot === slot && P.canWear(hero, o.id)).map(o => {
    const it = P.item(o.id);
    return `<button class="row ${o.by === hero ? 'on' : ''}" data-equip="${o.uid}"><b>${it.name}</b><span>${it.text}</span>
      <em>${o.by === hero ? 'porté ✓' : o.by ? `sur ${short[o.by]}` : 'équiper'}</em></button>`;
  }).join('');
  const kind = slot === 'arme' ? ` (${P.FAMILIES[P.familyOf(hero)].label.toLowerCase()})` : '';
  return `<div class="slots">${boxes}</div><h4>${SLOTS[slot]}${kind}</h4>${list || '<p class="dim">Rien pour l’instant : va à la forge.</p>'}`;
}

function treeTab(save: P.Save) {
  const points = P.freePoints(save, hero), learned = save.talents[hero];
  const columns = P.TREES[hero].map(b => `<div class="branch"><h4>${b.name}</h4>${b.nodes.map(n => {
    const state = learned.includes(n.id) ? 'on' : P.canLearn(save, hero, n.id) ? 'ready' : '';
    return `<button class="node ${state}" data-learn="${n.id}" ${state === 'ready' ? '' : 'disabled'}><b>${n.name}</b><span>${n.text}</span></button>`;
  }).join('<i></i>')}</div>`).join('');
  return `<div class="points"><span>${points} point${points > 1 ? 's' : ''} à placer · un par niveau</span>
    ${learned.length ? '<button class="small" data-reset="1">Tout redistribuer</button>' : ''}</div><div class="tree">${columns}</div>`;
}

function skillsTab(save: P.Save) {
  const level = P.heroLevel(save), slots = P.passiveSlots(save), worn = save.passives[hero];
  const actives = ACTIVES[hero].map((a, i) => {
    const locked = i === 1 && level < ALT_LEVEL, chosen = save.active[hero] === a.id;
    return activeCard(hero, i, locked ? `niveau ${ALT_LEVEL}` : chosen ? 'choisie ✓' : 'choisir', `data-active="${a.id}" ${locked ? 'disabled' : ''}`, chosen ? 'on' : '');
  }).join('');
  const passives = P.PASSIVES[hero].map(p => {
    const on = worn.includes(p.id), can = on || worn.length < slots;
    return `<button class="row ${on ? 'on' : ''}" data-passive="${p.id}" ${can ? '' : 'disabled'}><b>${p.name}</b><span>${p.text}</span>
      <em>${on ? 'active ✓' : !slots ? `niveau ${P.PASSIVE_LEVELS[0]}` : can ? 'activer' : 'emplacements pleins'}</em></button>`;
  }).join('');
  const nextSlot = P.PASSIVE_LEVELS[slots];
  return `<h4>Compétence principale <small class="dim">le bouton en combat</small></h4>${actives}
    <h4>Compétences passives ${worn.length}/${slots}${nextSlot ? ` <small class="dim">emplacement suivant au niveau ${nextSlot}</small>` : ''}</h4>${passives}`;
}

export function showHeroes(save: P.Save, actions: Actions) {
  const owned = save.recruited.includes(hero);
  const level = P.heroLevel(save), next = P.HERO_LEVELS[level], previous = P.HERO_LEVELS[level - 1];
  const st = P.runFor(save, 0).stats[hero];
  const heroes = P.HEROES.map(h => {
    const has = save.recruited.includes(h);
    return `<button class="tab ${h === hero ? 'on' : ''} ${has ? '' : 'locked'}" data-hero="${h}">
      ${face(h)}<small>${has ? short[h] : '🔒'}</small>${has && pending(save, h) ? '<u></u>' : ''}</button>`;
  }).join('');

  const identity = owned
    ? `<p>Niveau ${level}${next ? ` · ${save.xp - previous}/${next - previous} XP` : ' · maximum'}</p>
       <p class="dim">Vie ${st.hp} · Dégâts ${st.damage}${st.heal ? ` · Soin ${st.heal}` : ''}</p>`
    : `<button data-recruit="${hero}" ${P.canRecruit(save, hero) ? '' : 'disabled'}>${recruitLabel(save, hero)}</button>`;

  const tabs = ([['equipement', 'Équipement'], ['arbre', 'Arbre de talents'], ['competences', 'Compétences']] as [Tab, string][])
    .map(([id, label]) => `<button class="${id === tab ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('');
  const panel = owned
    ? `<div class="subtabs">${tabs}</div><div class="lists">${tab === 'equipement' ? equipmentTab(save) : tab === 'arbre' ? treeTab(save) : skillsTab(save)}</div>`
    : `<div class="lists"><h4>À débloquer</h4><p>${P.ROLES[hero]}</p><p class="dim">Il te faut ${P.RECRUITS[hero]!.gold} or et le niveau ${P.RECRUITS[hero]!.level}.</p>
        ${[0, 1].map(i => activeCard(hero, i, i ? `niveau ${ALT_LEVEL}` : 'de départ', 'disabled', '')).join('')}</div>`;

  open('Héros', `<div class="sheet">
      <aside><div id="model"></div><p><b>${STATS[hero].name}</b></p>${identity}</aside>
      <div class="panel">${panel}</div>
    </div>`,
  actions, (key, value) => {
    if (key === 'hero') hero = value as HeroKind;
    if (key === 'tab') tab = value as Tab;
    if (key === 'slot') slot = value as P.Slot;
    if (key === 'learn') P.learn(save, hero, value);
    if (key === 'reset') P.resetTalents(save, hero);
    if (key === 'passive') P.togglePassive(save, hero, value);
    if (key === 'active') P.chooseActive(save, hero, value);
    if (key === 'equip') P.equip(save, hero, Number(value));
    if (key === 'recruit') P.recruit(save, value as HeroKind);
    actions.changed();
    showHeroes(save, actions);
  }, 'Retour', `<nav>${heroes}</nav>`);
  preview.show($('model'), hero);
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
  const goods = (list: P.Item[]) => `<div class="grid">${list.filter(i => i.cost).map(i => {
    const locked = i.forge! > save.forge;
    const count = save.items.filter(o => o.id === i.id).length;
    return `<button class="row" data-craft="${i.id}" ${locked || save.gold < i.cost! ? 'disabled' : ''}>
      <b>${i.name}${count ? ` ×${count}` : ''}</b><span>${i.text}</span><em>${locked ? `forge niv. ${i.forge}` : `${i.cost} or`}</em></button>`;
  }).join('')}</div>`;
  const shelves = (Object.keys(P.FAMILIES) as P.Family[]).map(f => {
    const users = P.FAMILIES[f].users.filter(h => save.recruited.includes(h));
    return `<h4 class="shelf">${P.FAMILIES[f].label} ${users.map(face).join('')}</h4>${goods(P.ITEMS.filter(i => i.family === f))}`;
  }).join('') + (['armure', 'bijou'] as const).map(s => `<h4 class="shelf">${SLOTS[s]}s <small class="dim">pour tous</small></h4>${goods(P.ITEMS.filter(i => i.slot === s))}`).join('');
  const upgrade = next
    ? `<button class="row" data-upgrade="1" ${save.gold < next.cost || P.playerLevel(save) < next.player ? 'disabled' : ''}>
        <b>Améliorer la forge</b><span>Débloque de meilleurs objets</span><em>${P.playerLevel(save) < next.player ? `niveau ${next.player} requis` : `${next.cost} or`}</em></button>`
    : '<p class="dim">La forge est au niveau maximum.</p>';
  open(`Forge · niveau ${save.forge}`, `<p><b>${save.gold} or</b></p>${upgrade}${shelves}`,
    actions, (key, value) => {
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
    r.item ? `<p class="big gold">Butin : ${P.item(r.item).name}</p><p class="dim">À équiper à la caserne.</p>` : '',
    r.heroLevel ? `<p class="gold">Tes héros passent niveau ${r.heroLevel} : un point de talent chacun. Va voir la caserne !</p>` : '',
    r.playerLevel === P.UNLOCK.forge ? '<p class="gold">La forge est ouverte !</p>' : '',
  ].join('');
  open(won ? 'Victoire !' : 'Repli au village', `<div class="centre">${lines}</div>`, actions, () => {}, 'Au village');
}
