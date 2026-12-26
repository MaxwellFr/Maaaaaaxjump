// Bonus choisis entre deux salles : ils ne durent que le temps de l'expédition.
import type { State } from './sim.ts';
import type { HeroKind } from './config.ts';

export interface Boon { id: string; name: string; text: string; glyph: string; color: string; apply(s: State): void }

const heroes = (s: State) => s.party.map(k => ({ kind: k, stats: s.stats[k], perks: s.perks[k], power: s.power[k] }));
const each = (s: State, f: (h: ReturnType<typeof heroes>[number]) => void) => heroes(s).forEach(f);
const unit = (s: State, k: HeroKind) => s.units.find(u => u.kind === k);
const boon = (id: string, name: string, text: string, glyph: string, color: string, apply: Boon['apply']): Boon => ({ id, name, text, glyph, color, apply });

export const BOONS: Boon[] = [
  boon('fureur', 'Fureur', '+25 % de dégâts et soins', 'rage', '#b3402a', s => each(s, h => {
    h.stats.damage = Math.round(h.stats.damage * 1.25);
    if (h.stats.heal) h.stats.heal = Math.round(h.stats.heal * 1.25);
  })),
  boon('titan', 'Titan', '+25 % de vie maximale', 'vigueur', '#2f8a4a', s => each(s, h => {
    const more = Math.round(h.stats.hp * 0.25), u = unit(s, h.kind);
    h.stats.hp += more;
    if (u && u.hp > 0) u.hp += more;
  })),
  boon('sang', 'Pacte de sang', 'Vole 12 % des dégâts en vie', 'sangsue', '#8e2340', s => each(s, h => (h.perks.lifesteal += 0.12))),
  boon('oeil', 'Œil du destin', '15 % de coups doubles', 'faille', '#8e4fc7', s => each(s, h => (h.perks.crit += 0.15))),
  boon('pierre', 'Peau de pierre', '-12 % de dégâts subis', 'acier', '#6b7280', s => each(s, h => (h.perks.armor = Math.min(0.6, h.perks.armor + 0.12)))),
  boon('vent', 'Vent vif', 'Attaques 15 % plus rapides', 'cadence', '#2a8c96', s => each(s, h => (h.stats.cooldown *= 0.85))),
  boon('arcanes', 'Arcanes', 'Compétences +30 %', 'archimage', '#3a55c4', s => each(s, h => (h.power.skill *= 1.3))),
  boon('sablier', 'Sablier', 'Compétences 20 % plus vite', 'zele', '#c79a1e', s => each(s, h => (h.power.cooldown *= 0.8))),
  boon('ronces', 'Ronces', 'Renvoie 25 % des coups reçus', 'epines', '#4f7a2a', s => each(s, h => (h.perks.thorns += 0.25))),
  boon('fauche', 'Fauche', 'Les coups touchent les voisins', 'balayage', '#a05a1e', s => each(s, h => (h.perks.splash += 0.3))),
  boon('source', 'Source sacrée', 'Relève et soigne tout le groupe', 'lumiere', '#1e9ac7', s => {
    for (const u of s.units) if (u.hero) { u.hp = s.stats[u.kind].hp; u.order = null; }
  }),
];
export const boonById = (id: string) => BOONS.find(b => b.id === id)!;

// Trois propositions différentes, tirées d'une graine (rejouable à l'identique).
export function offer(seed: number): { ids: string[]; seed: number } {
  const pool = BOONS.map(b => b.id), ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    seed = (seed * 48271) % 2147483647 || 1;
    ids.push(...pool.splice(seed % pool.length, 1));
  }
  return { ids, seed };
}
