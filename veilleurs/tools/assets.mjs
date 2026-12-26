// Allège les modèles KayKit (CC0) : ne garde que les animations et pièces utiles.
// Usage : node tools/assets.mjs <dossier contenant les trois packs décompressés>
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample } from '@gltf-transform/functions';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = readdirSync(process.argv[2], { recursive: true }).map(f => join(process.argv[2], f)).filter(f => statSync(f).isFile());
const find = name => {
  const hit = files.find(f => f.endsWith('/' + name));
  if (!hit) throw new Error('Introuvable : ' + name);
  return hit;
};

async function make(source, out, { clips = [], drop = null } = {}) {
  const doc = await io.read(find(source));
  for (const a of doc.getRoot().listAnimations()) {
    if (clips.includes(a.getName())) continue;
    for (const c of a.listChannels()) c.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  if (drop) for (const n of doc.getRoot().listNodes()) if (n.getMesh() && drop.test(n.getName())) n.dispose();
  await doc.transform(resample(), prune(), dedup(), quantize());
  await io.write(`src/assets/${out}.glb`, doc);
  console.log(out, Math.round(statSync(`src/assets/${out}.glb`).size / 1024), 'Ko');
}

const hero = ['Idle', 'Running_A', 'Death_A', 'Cheer', 'Spellcast_Raise'];
await make('Knight.glb', 'chevalier', { clips: [...hero, '1H_Melee_Attack_Slice_Diagonal'], drop: /Offhand|2H_|Rectangle|Round|Spike/ });
await make('Mage.glb', 'mage', { clips: [...hero, 'Spellcast_Shoot'], drop: /Spellbook_open/ });
await make('Rogue_Hooded.glb', 'rodeuse', { clips: [...hero, '2H_Ranged_Shoot'], drop: /Knife|Throwable|1H_/ });
await make('Barbarian.glb', 'barbare', { clips: [...hero, '2H_Melee_Attack_Chop', '2H_Melee_Attack_Spin'], drop: /Offhand|1H_|Round|Mug/ });
await make('Rogue.glb', 'voleuse', { clips: [...hero, 'Dualwield_Melee_Attack_Stab'], drop: /Crossbow|Throwable/ });

const foe = ['Idle', 'Running_A', 'Death_C_Skeletons', 'Spawn_Ground_Skeletons', '1H_Melee_Attack_Chop'];
await make('Skeleton_Minion.glb', 'squelette', { clips: foe });
await make('Skeleton_Warrior.glb', 'brute', { clips: foe });
await make('Skeleton_Mage.glb', 'liche', { clips: [...foe.filter(c => c !== '1H_Melee_Attack_Chop'), 'Spellcast_Shoot'] });
await make('Skeleton_Blade.gltf', 'lame');
await make('Skeleton_Axe.gltf', 'hache');

for (const prop of ['floor_tile_large', 'floor_tile_large_rocks', 'wall', 'wall_cracked', 'pillar_decorated', 'banner_blue', 'banner_red', 'torch_mounted', 'barrel_large', 'crates_stacked', 'rubble_half'])
  await make(`${prop}.gltf.glb`, prop);
await make('chest_gold.glb', 'chest_gold');
// Village (Medieval Hexagon Pack)
for (const b of ['castle', 'barracks', 'blacksmith', 'tavern', 'church', 'home_A', 'home_B', 'well', 'market'])
  await make(`building_${b}_blue.gltf`, `village_${b}`);
for (const d of ['trees_A_large', 'tree_single_A', 'mountain_A_grass_trees', 'flag_blue']) await make(`${d}.gltf`, `village_${d}`);
// Carte des chapitres
await make('hex_grass.gltf', 'map_hex');
await make('building_windmill_blue.gltf', 'map_windmill');
await make('building_tower_A_blue.gltf', 'map_tower');
await make('mountain_A.gltf', 'map_mountain');
await make('mountain_B_grass_trees.gltf', 'map_peaks');
await make('rock_single_A.gltf', 'map_rock');
await make('tent.gltf', 'map_tent');
await make('cloud_big.gltf', 'map_cloud');
await make('trees_B_medium.gltf', 'map_trees');
