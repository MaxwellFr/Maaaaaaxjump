// Écrans hors combat : carte des donjons, héros, forge et butin.
import { DUNGEONS, SKILLS, STATS } from './config.ts';
import type { HeroKind } from './config.ts';
import { ICONS } from './icons.ts';
import * as P from './progress.ts';

export interface Actions {
  close(): void;
  start(dungeon: number): void;
  changed(): void;          // la sauvegarde a été modifiée
}

const $ = (id: string) => document.getElementById(id)!;
const short: Record<HeroKind, string> = { gardien: 'Aldric', pretresse: 'Ysolde', mage: 'Orwen', rodeuse: 'Lyra' };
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
  open('Portail des donjons', `<div class="cards">${cards}</div>`, actions, (_, value) => actions.start(Number(value)));
}

export function showHeroes(save: P.Save, actions: Actions) {
  const level = P.heroLevel(save), points = P.freePoints(save, hero);
  const next = P.HERO_LEVELS[level], previous = P.HERO_LEVELS[level - 1];
  const run = P.runFor(save, 0), st = run.stats[hero];
  const tabs = P.HEROES.map(h => `<button class="tab ${h === hero ? 'on' : ''}" data-hero="${h}">
    <i style="--hero:${ICONS[h].color}">${ICONS[h].art}</i>${short[h]}${P.freePoints(save, h) > 0 ? '<u></u>' : ''}</button>`).join('');
  const talents = P.TALENTS[hero].map(t => {
    const owned = save.talents[hero].includes(t.id);
    const need = t.needs && !save.talents[hero].includes(t.needs) ? `Demande ${P.TALENTS[hero].find(x => x.id === t.needs)!.name}` : '';
    return `<button class="row talent ${owned ? 'on' : ''}" data-learn="${t.id}" ${P.canLearn(save, hero, t) ? '' : 'disabled'}>
      <b>${t.name}</b><span>${t.text}</span><em>${owned ? 'appris ✓' : need || '1 point'}</em></button>`;
  }).join('');
  const gear = (['arme', 'armure'] as P.Slot[]).map(slot => {
    const list = save.items.filter(o => P.item(o.id).slot === slot).map(o => {
      const it = P.item(o.id);
      return `<button class="row ${o.by === hero ? 'on' : ''}" data-equip="${o.uid}"><b>${it.name}</b><span>${it.text}</span>
        <em>${o.by === hero ? 'porté ✓' : o.by ? `sur ${short[o.by]}` : 'équiper'}</em></button>`;
    }).join('');
    return `<h4>${slot === 'arme' ? 'Arme' : 'Armure'}</h4>${list || '<p class="dim">Rien pour l’instant : va à la forge.</p>'}`;
  }).join('');
  open('Caserne des héros', `<nav>${tabs}</nav>
    <p><b>${STATS[hero].name}</b> · niveau ${level}${next ? ` · ${save.xp - previous}/${next - previous} XP` : ' · niveau maximum'}</p>
    <p class="dim">Vie ${st.hp} · Dégâts ${st.damage}${st.heal ? ` · Soin ${st.heal}` : ''} · ${SKILLS[hero].label}</p>
    <div class="cols"><section><h4>Talents (${points} point${points > 1 ? 's' : ''})</h4>${talents}</section><section>${gear}</section></div>`,
  actions, (key, value) => {
    if (key === 'hero') hero = value as HeroKind;
    if (key === 'learn') { P.learn(save, hero, value); actions.changed(); }
    if (key === 'equip') { P.equip(save, hero, Number(value)); actions.changed(); }
    showHeroes(save, actions);
  });
}

export function showForge(save: P.Save, actions: Actions) {
  const next = P.FORGE_UPGRADES.find(u => u.level === save.forge + 1);
  const goods = P.ITEMS.filter(i => i.cost).map(i => {
    const locked = i.forge! > save.forge;
    const count = save.items.filter(o => o.id === i.id).length;
    return `<button class="row" data-craft="${i.id}" ${locked || save.gold < i.cost! ? 'disabled' : ''}>
      <b>${i.name}${count ? ` ×${count}` : ''}</b><span>${i.text}</span><em>${locked ? `forge niv. ${i.forge}` : `${i.cost} or`}</em></button>`;
  }).join('');
  const upgrade = next
    ? `<button class="row" data-upgrade="1" ${save.gold < next.cost || P.playerLevel(save) < next.player ? 'disabled' : ''}>
        <b>Améliorer la forge</b><span>Débloque de meilleurs objets</span><em>${P.playerLevel(save) < next.player ? `niveau ${next.player} requis` : `${next.cost} or`}</em></button>`
    : '<p class="dim">La forge est au niveau maximum.</p>';
  open(`Forge · niveau ${save.forge}`, `<p><b>${save.gold} or</b></p>${upgrade}<h4>Fabriquer</h4><div class="grid">${goods}</div>`,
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
