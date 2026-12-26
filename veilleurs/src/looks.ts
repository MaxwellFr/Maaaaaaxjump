// Apparence de chaque personnage, partagée entre le combat et les menus.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RACE } from './config.ts';
import type { HeroKind, Kind, RaceId } from './config.ts';
import { commander } from './commanders.ts';
import type { CommanderId } from './commanders.ts';

export type Figure = Exclude<Kind, 'dragon'> | CommanderId;
import type { ModelName, Models } from './models.ts';

export interface Look {
  model: ModelName;
  scale: number;
  attack: string;
  skill?: string;
  hide?: RegExp;
  weapon?: ModelName;
  ivory?: boolean;    // robe recolorée pour la prêtresse
  tint?: number;      // teinte propre au personnage
  height: number;     // hauteur de la barre de vie
  glow?: number;      // halo magique du boss
}

export const LOOKS: Record<Figure, Look> = {
  aldara:   { model: 'chevalier', scale: 0.88, attack: '1H_Melee_Attack_Slice_Diagonal', hide: /Helmet|Shield|Badge/, tint: 0xbcd4ff, height: 2.5 },
  grom:     { model: 'barbare', scale: 1, attack: '2H_Melee_Attack_Chop', hide: /Hat/, tint: 0xd97a5a, height: 2.8 },
  kitsa:    { model: 'mage', scale: 0.84, attack: 'Spellcast_Shoot', hide: /Hat|Wand|Spellbook/, tint: 0xffc59a, height: 2.4 },
  elderion: { model: 'mage', scale: 0.92, attack: 'Spellcast_Shoot', hide: /Hat|Wand|Spellbook/, tint: 0x8fe0b0, height: 2.7 },
  baruk:    { model: 'barbare', scale: 1.05, attack: '2H_Melee_Attack_Chop', hide: /Hat|Axe/, tint: 0xe0b070, height: 2.9 },
  gardien:   { model: 'chevalier', scale: 0.9, attack: '1H_Melee_Attack_Slice_Diagonal', skill: 'Spellcast_Raise', height: 2.5 },
  pretresse: { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Hat|Wand|Spellbook/, ivory: true, height: 2.3 },
  mage:      { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Staff/, height: 2.7 },
  rodeuse:   { model: 'rodeuse', scale: 0.84, attack: '2H_Ranged_Shoot', skill: '2H_Ranged_Shoot', height: 2.3 },
  barbare:   { model: 'barbare', scale: 0.9, attack: '2H_Melee_Attack_Chop', skill: '2H_Melee_Attack_Spin', height: 2.6 },
  voleuse:   { model: 'voleuse', scale: 0.82, attack: 'Dualwield_Melee_Attack_Stab', skill: 'Dualwield_Melee_Attack_Stab', height: 2.2 },
  paladin:   { model: 'chevalier', scale: 0.86, attack: '1H_Melee_Attack_Slice_Diagonal', skill: 'Spellcast_Raise', hide: /Helmet|Cape/, tint: 0xffdf8a, height: 2.4 },
  druide:    { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Hat|Wand|Spellbook/, tint: 0x9fdc8a, height: 2.3 },
  necro:     { model: 'mage', scale: 0.8, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Staff|Cape/, tint: 0x8fe0d0, height: 2.6 },
  chasseur:  { model: 'rodeuse', scale: 0.88, attack: '2H_Ranged_Shoot', skill: '2H_Ranged_Shoot', hide: /Cape/, tint: 0xffb27a, height: 2.4 },
  berserk:   { model: 'barbare', scale: 0.98, attack: '2H_Melee_Attack_Chop', skill: '2H_Melee_Attack_Spin', hide: /Hat|Cape/, tint: 0xc9a9ff, height: 2.8 },
  duelliste: { model: 'voleuse', scale: 0.82, attack: 'Dualwield_Melee_Attack_Stab', skill: 'Dualwield_Melee_Attack_Stab', hide: /Cape/, tint: 0xff9a9a, height: 2.2 },
  squelette: { model: 'squelette', scale: 0.72, attack: '1H_Melee_Attack_Chop', weapon: 'lame', height: 1.9 },
  brute:     { model: 'brute', scale: 1.05, attack: '1H_Melee_Attack_Chop', weapon: 'hache', height: 2.8 },
  liche:     { model: 'liche', scale: 1.5, attack: 'Spellcast_Shoot', height: 4.3, glow: 0x7dff4a },
};

// Remplace les violets de la texture du mage par de l'ivoire.
function ivory(source: THREE.Texture): THREE.Texture {
  const img = source.image as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < data.data.length; i += 4) {
    c.setRGB(data.data[i] / 255, data.data[i + 1] / 255, data.data[i + 2] / 255, THREE.SRGBColorSpace).getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.s < 0.15) continue;
    if (hsl.h > 0.62 && hsl.h < 0.78) c.setHSL(0.12, 0.45, Math.min(0.93, 0.55 + hsl.l * 0.7), THREE.SRGBColorSpace);   // robe : ivoire
    else if (hsl.h > 0.85 && hsl.h < 0.97) c.setHSL(0.11, 0.85, Math.min(0.65, hsl.l + 0.15), THREE.SRGBColorSpace);    // galons : or
    else continue;
    c.getRGB(c, THREE.SRGBColorSpace);
    data.data[i] = c.r * 255; data.data[i + 1] = c.g * 255; data.data[i + 2] = c.b * 255;
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = source.flipY;
  tex.colorSpace = source.colorSpace;
  return tex;
}

let ivoryMap: THREE.Texture | undefined;

// Les traits de chaque race, ajoutés aux os de la tête et des hanches.
const FUR: Partial<Record<RaceId, number>> = { vulpe: 0xe8742c, ted: 0x8a5a34, orc: 0x6f9a45, sylvain: 0x5fae4a };
function addRace(body: THREE.Object3D, race: RaceId) {
  const color = FUR[race];
  const head = body.getObjectByName('head'), hips = body.getObjectByName('hips');
  if (color === undefined || !head) return;
  const fur = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
  const pale = new THREE.MeshStandardMaterial({ color: race === 'vulpe' ? 0xfff1dd : 0xd9b48c, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.6 });
  const part = (to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rz = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = true;
    to.add(m);
    return m;
  };
  for (const side of [-1, 1]) {
    if (race === 'vulpe') {
      part(head, new THREE.ConeGeometry(0.22, 0.55, 4), fur, side * 0.34, 1.12, 0, -side * 0.3);
      part(head, new THREE.ConeGeometry(0.11, 0.32, 4), pale, side * 0.34, 1.07, 0.09, -side * 0.3);
    }
    if (race === 'ted') {
      part(head, new THREE.SphereGeometry(0.24, 10, 8), fur, side * 0.42, 1.02, 0);
      part(head, new THREE.SphereGeometry(0.12, 8, 6), pale, side * 0.42, 1.02, 0.19);
    }
    if (race === 'orc') {
      part(head, new THREE.ConeGeometry(0.07, 0.24, 6), pale, side * 0.17, 0.3, 0.52);
      part(head, new THREE.ConeGeometry(0.11, 0.42, 4), fur, side * 0.6, 0.55, 0, -side * 1.25);
    }
    if (race === 'sylvain') {
      part(head, new THREE.ConeGeometry(0.12, 0.6, 4), fur, side * 0.66, 0.62, 0, -side * 1.05);
      part(head, new THREE.ConeGeometry(0.05, 0.42, 5), dark, side * 0.26, 1.15, 0, -side * 0.45);
      part(head, new THREE.ConeGeometry(0.035, 0.22, 5), dark, side * 0.4, 1.17, 0, -side * 1.3);
    }
  }
  if (race === 'vulpe' || race === 'ted') {
    part(head, new THREE.SphereGeometry(race === 'ted' ? 0.23 : 0.18, 10, 8), pale, 0, 0.3, 0.46).scale.set(1.1, 0.8, race === 'ted' ? 0.9 : 1.25);
    part(head, new THREE.SphereGeometry(0.07, 8, 6), dark, 0, 0.36, race === 'ted' ? 0.67 : 0.69);
  }
  if (race === 'vulpe' && hips) {
    part(hips, new THREE.SphereGeometry(0.22, 10, 8), fur, 0, 0.12, -0.55, 0, 0).scale.set(1, 1, 2.1);
    part(hips, new THREE.SphereGeometry(0.15, 8, 6), pale, 0, 0.2, -0.99);
  }
  if (race === 'ted' && hips) part(hips, new THREE.SphereGeometry(0.15, 8, 6), fur, 0, 0.1, -0.42);
}

export function buildBody(kind: Figure, models: Models): THREE.Object3D {
  const look = LOOKS[kind];
  const body = clone(models[look.model].scene);
  body.name = 'body';
  body.scale.setScalar(look.scale);
  body.traverse(o => {
    if (look.hide?.test(o.name)) o.visible = false;
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.frustumCulled = false;
    if (look.tint !== undefined) {
      const own = (m.material as THREE.MeshStandardMaterial).clone();
      own.color.multiply(new THREE.Color(look.tint));
      m.material = own;
    }
    if (look.ivory) {
      const own = (m.material as THREE.MeshStandardMaterial).clone();
      own.map = ivoryMap ??= ivory(own.map!);
      m.material = own;
    }
  });
  // Three.js retire les points des noms d'os : « handslot.r » devient « handslotr ».
  const race: RaceId | undefined = kind in RACE ? RACE[kind as HeroKind] : ['aldara', 'grom', 'kitsa', 'elderion', 'baruk'].includes(kind) ? commander(kind).race : undefined;
  if (race) {
    addRace(body, race);
    // La peau et le pelage teintent la tête, et les casques laissent passer les oreilles.
    const skin = race === 'orc' ? 0x9fd07a : race === 'ted' ? 0xc99a72 : race === 'vulpe' ? 0xffb474 : undefined;
    if (race !== 'humain') body.traverse(o => {
      const m = o as THREE.Mesh;
      if (/_(Helmet|Hat)$/.test(o.name)) o.visible = false;
      if (skin === undefined || !m.isMesh || !/_Head(_Hooded)?$/.test(o.name)) return;
      const own = (m.material as THREE.MeshStandardMaterial).clone();
      own.color.multiply(new THREE.Color(skin));
      m.material = own;
    });
  }
  if (look.weapon) body.getObjectByName('handslotr')?.add(models[look.weapon].scene.clone());
  return body;
}
