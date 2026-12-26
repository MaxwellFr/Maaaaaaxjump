// Écrans hors combat : carte des donjons, héros, forge et butin.
import { DUNGEONS, SKILLS, STATS } from './config.ts';
import type { HeroKind } from './config.ts';
import { ICONS } from './icons.ts';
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

function open(title: string, body: string, actions: Actions, onClick: (key: string, value: string) => void, closeLabel = 'Retour') {
  const screen = $('screen');
  const scroll = screen.querySelector('.body')?.scrollTop ?? 0;
  const same = screen.dataset.title === title;
  screen.dataset.title = title;
  screen.hidden = false;
  screen.innerHTML = `<header><h2>${title}</h2><button data-close>${closeLabel}</button></header><div class="body">${body}</div>`;
  if (same) screen.querySelector('.body')!.scrollTop = scroll;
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

export function showHeroes(save: P.Save, actions: Actions) {
  const level = P.heroLevel(save), points = P.freePoints(save, hero);
  const next = P.HERO_LEVELS[level], previous = P.HERO_LEVELS[level - 1];
  const run = P.runFor(save, 0), st = run.stats[hero];
  if (!save.recruited.includes(hero)) hero = save.recruited[0];
  const tabs = save.recruited.map(h => `<button class="tab ${h === hero ? 'on' : ''}" data-hero="${h}">
    ${face(h)}<small>${short[h]}</small>${P.freePoints(save, h) > 0 ? '<u></u>' : ''}</button>`).join('');
  const talents = P.TALENTS[hero].map(t => {
    const owned = save.talents[hero].includes(t.id);
    const need = t.needs && !save.talents[hero].includes(t.needs) ? `Demande ${P.TALENTS[hero].find(x => x.id === t.needs)!.name}` : '';
    return `<button class="row talent ${owned ? 'on' : ''}" data-learn="${t.id}" ${P.canLearn(save, hero, t) ? '' : 'disabled'}>
      <b>${t.name}</b><span>${t.text}</span><em>${owned ? 'appris ✓' : need || '1 point'}</em></button>`;
  }).join('');
  const gear = (['arme', 'armure'] as P.Slot[]).map(slot => {
    const list = save.items.filter(o => P.item(o.id).slot === slot && P.canWear(hero, o.id)).map(o => {
      const it = P.item(o.id);
      return `<button class="row ${o.by === hero ? 'on' : ''}" data-equip="${o.uid}"><b>${it.name}</b><span>${it.text}</span>
        <em>${o.by === hero ? 'porté ✓' : o.by ? `sur ${short[o.by]}` : 'équiper'}</em></button>`;
    }).join('');
    return `<h4>${slot === 'arme' ? `Arme (${P.FAMILIES[P.familyOf(hero)].label.toLowerCase()})` : 'Armure'}</h4>${list || '<p class="dim">Rien pour l’instant : va à la forge.</p>'}`;
  }).join('');
  open('Caserne des héros', `<nav>${tabs}</nav>
    <div class="sheet">
      <aside><div id="model"></div>
        <p><b>${STATS[hero].name}</b></p>
        <p>Niveau ${level}${next ? ` · ${save.xp - previous}/${next - previous} XP` : ' · maximum'}</p>
        <p class="dim">Vie ${st.hp} · Dégâts ${st.damage}${st.heal ? ` · Soin ${st.heal}` : ''}<br>${SKILLS[hero].label}</p></aside>
      <div class="lists"><section>${gear}</section><section><h4>Talents (${points} point${points > 1 ? 's' : ''})</h4>${talents}</section></div>
    </div>`,
  actions, (key, value) => {
    if (key === 'hero') hero = value as HeroKind;
    if (key === 'learn') { P.learn(save, hero, value); actions.changed(); }
    if (key === 'equip') { P.equip(save, hero, Number(value)); actions.changed(); }
    showHeroes(save, actions);
  });
  preview.show($('model'), hero);
}

export function showTavern(save: P.Save, actions: Actions) {
  const cards = P.HEROES.map(h => {
    const owned = save.recruited.includes(h), inParty = save.party.includes(h), r = P.RECRUITS[h];
    let button: string;
    if (!owned) {
      const why = P.playerLevel(save) < r!.level ? `Niveau ${r!.level} requis` : `Recruter · ${r!.gold} or`;
      button = `<button data-recruit="${h}" ${P.canRecruit(save, h) ? '' : 'disabled'}>${why}</button>`;
    } else if (inParty) {
      button = `<button class="out" data-toggle="${h}" ${save.party.length > 1 ? '' : 'disabled'}>Retirer du groupe</button>`;
    } else {
      button = `<button data-toggle="${h}" ${save.party.length < 4 ? '' : 'disabled'}>${save.party.length < 4 ? 'Ajouter au groupe' : 'Groupe complet'}</button>`;
    }
    return `<article class="card hero ${owned ? '' : 'locked'} ${inParty ? 'on' : ''}">
      ${face(h)}<h3>${STATS[h].name}</h3><p class="dim">${P.ROLES[h]}</p>
      <p class="dim">${SKILLS[h].label}${owned ? '' : ' · à débloquer'}</p>${button}</article>`;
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
  }).join('') + `<h4 class="shelf">Armures <small class="dim">pour tous</small></h4>${goods(P.ITEMS.filter(i => i.slot === 'armure'))}`;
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
    r.heroLevel ? `<p class="gold">Tes héros passent niveau ${r.heroLevel} : un point de talent chacun !</p>` : '',
    r.playerLevel === P.UNLOCK.forge ? '<p class="gold">La forge est ouverte !</p>' : '',
  ].join('');
  open(won ? 'Victoire !' : 'Repli au village', `<div class="centre">${lines}</div>`, actions, () => {}, 'Au village');
}
