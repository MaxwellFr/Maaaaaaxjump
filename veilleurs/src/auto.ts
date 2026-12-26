// Mode Auto : le groupe se bat seul. Le joueur peut toujours reprendre la main.
import { effectOf, isBoss } from './config.ts';
import { order, useSkill, useUltimate } from './sim.ts';
import type { State } from './sim.ts';

export function autoplay(s: State) {
  if (s.phase !== 'fight') return;
  const foes = s.units.filter(u => !u.hero);
  const prey = foes.find(u => u.kind === 'squelette') ?? foes[0];
  const party = s.units.filter(u => u.hero && u.hp > 0);
  const ratio = (u: (typeof party)[number]) => u.hp / s.stats[u.kind].hp;
  const weakest = [...party].sort((a, b) => ratio(a) - ratio(b))[0];
  const hurt = party.filter(h => ratio(h) < 0.6).length;
  // L'ultime part dès qu'il sert : armée entamée, mêlée nombreuse ou boss.
  if (hurt > 1 || foes.length > 2 || foes.some(f => isBoss(f.kind))) useUltimate(s);
  for (const h of party) {
    const m = s.slam;
    if (m && Math.hypot(h.x - m.x, h.z - m.z) < 3) order(s, h.id, { type: 'move', x: m.x > 0 ? m.x - 3.5 : m.x + 3.5, z: h.z });
    else if (s.stats[h.kind].heal && ratio(weakest) < 1) order(s, h.id, { type: 'target', id: weakest.id });
    else if (prey) order(s, h.id, { type: 'target', id: prey.id });
    const hero = h.kind as keyof State['actives'];
    const support = ['lumiere', 'renaissance', 'germes'].includes(effectOf(hero, s.actives[hero]));
    if (support ? hurt > 1 || s.units.some(u => u.hero && u.hp <= 0) : foes.length > 0) useSkill(s, h.kind as keyof State['actives']);
  }
}
