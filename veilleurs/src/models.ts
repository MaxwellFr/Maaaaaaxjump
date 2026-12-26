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

const SOURCES = { chevalier, mage, rodeuse, squelette, brute, lame, hache, floor, floorRocks, wall, wallCracked, pillar, bannerBlue, bannerRed, torch, barrel, crates, rubble, chest };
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
