import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

import chevalier from './assets/chevalier.glb?inline';
import mage from './assets/mage.glb?inline';
import rodeuse from './assets/rodeuse.glb?inline';
import squelette from './assets/squelette.glb?inline';
import brute from './assets/brute.glb?inline';
import lame from './assets/lame.glb?inline';
import hache from './assets/hache.glb?inline';
import floor from './assets/floor_tile_large.glb?inline';
import floorRocks from './assets/floor_tile_large_rocks.glb?inline';
import wall from './assets/wall.glb?inline';
import wallCracked from './assets/wall_cracked.glb?inline';
import pillar from './assets/pillar_decorated.glb?inline';
import bannerBlue from './assets/banner_blue.glb?inline';
import bannerRed from './assets/banner_red.glb?inline';
import torch from './assets/torch_mounted.glb?inline';
import barrel from './assets/barrel_large.glb?inline';
import crates from './assets/crates_stacked.glb?inline';
import rubble from './assets/rubble_half.glb?inline';
import chest from './assets/chest_gold.glb?inline';
import barbare from './assets/barbare.glb?inline';
import voleuse from './assets/voleuse.glb?inline';
import liche from './assets/liche.glb?inline';
import village_castle from './assets/village_castle.glb?inline';
import village_barracks from './assets/village_barracks.glb?inline';
import village_blacksmith from './assets/village_blacksmith.glb?inline';
import village_tavern from './assets/village_tavern.glb?inline';
import village_church from './assets/village_church.glb?inline';
import village_home_A from './assets/village_home_A.glb?inline';
import village_home_B from './assets/village_home_B.glb?inline';
import village_well from './assets/village_well.glb?inline';
import village_market from './assets/village_market.glb?inline';
import village_trees_A_large from './assets/village_trees_A_large.glb?inline';
import village_tree_single_A from './assets/village_tree_single_A.glb?inline';
import village_mountain_A_grass_trees from './assets/village_mountain_A_grass_trees.glb?inline';
import village_flag_blue from './assets/village_flag_blue.glb?inline';
import map_hex from './assets/map_hex.glb?inline';
import map_windmill from './assets/map_windmill.glb?inline';
import map_tower from './assets/map_tower.glb?inline';
import map_mountain from './assets/map_mountain.glb?inline';
import map_peaks from './assets/map_peaks.glb?inline';
import map_rock from './assets/map_rock.glb?inline';
import map_tent from './assets/map_tent.glb?inline';
import map_cloud from './assets/map_cloud.glb?inline';
import map_trees from './assets/map_trees.glb?inline';

const SOURCES = { map_hex, map_windmill, map_tower, map_mountain, map_peaks, map_rock, map_tent, map_cloud, map_trees, barbare, voleuse, liche, village_castle, village_barracks, village_blacksmith, village_tavern, village_church, village_home_A, village_home_B, village_well, village_market, village_trees_A_large, village_tree_single_A, village_mountain_A_grass_trees, village_flag_blue, chevalier, mage, rodeuse, squelette, brute, lame, hache, floor, floorRocks, wall, wallCracked, pillar, bannerBlue, bannerRed, torch, barrel, crates, rubble, chest };
export type ModelName = keyof typeof SOURCES;
export type Models = Record<ModelName, GLTF>;

// Les modèles sont intégrés à la page : aucun téléchargement séparé.
function bytes(uri: string): ArrayBuffer {
  const raw = atob(uri.slice(uri.indexOf(',') + 1));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out.buffer;
}

export async function loadModels(): Promise<Models> {
  const loader = new GLTFLoader();
  // Textures chargées comme de simples images (pas de fetch, bloqué sur certains hébergeurs).
  loader.register(parser => {
    (parser as unknown as { textureLoader: THREE.Loader }).textureLoader = new THREE.TextureLoader(parser.options.manager);
    return { name: 'images' };
  });
  const entries = await Promise.all(
    Object.entries(SOURCES).map(async ([name, uri]) => [name, await loader.parseAsync(bytes(uri), '')] as const),
  );
  return Object.fromEntries(entries) as Models;
}
