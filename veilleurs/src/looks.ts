// Apparence de chaque personnage, partagée entre le combat et les menus.
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Kind } from './config.ts';
import type { ModelName, Models } from './models.ts';

export interface Look {
  model: ModelName;
  scale: number;
  attack: string;
  skill?: string;
  hide?: RegExp;
  weapon?: ModelName;
  ivory?: boolean;    // robe recolorée pour la prêtresse
  height: number;     // hauteur de la barre de vie
  glow?: number;      // halo magique du boss
}

export const LOOKS: Record<Exclude<Kind, 'dragon'>, Look> = {
  gardien:   { model: 'chevalier', scale: 0.9, attack: '1H_Melee_Attack_Slice_Diagonal', skill: 'Spellcast_Raise', height: 2.5 },
  pretresse: { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Hat|Wand|Spellbook/, ivory: true, height: 2.3 },
  mage:      { model: 'mage', scale: 0.82, attack: 'Spellcast_Shoot', skill: 'Spellcast_Raise', hide: /Staff/, height: 2.7 },
  rodeuse:   { model: 'rodeuse', scale: 0.84, attack: '2H_Ranged_Shoot', skill: '2H_Ranged_Shoot', height: 2.3 },
  barbare:   { model: 'barbare', scale: 0.9, attack: '2H_Melee_Attack_Chop', skill: '2H_Melee_Attack_Spin', height: 2.6 },
  voleuse:   { model: 'voleuse', scale: 0.82, attack: 'Dualwield_Melee_Attack_Stab', skill: 'Dualwield_Melee_Attack_Stab', height: 2.2 },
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

export function buildBody(kind: Exclude<Kind, 'dragon'>, models: Models): THREE.Object3D {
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
    if (look.ivory) {
      const own = (m.material as THREE.MeshStandardMaterial).clone();
      own.map = ivoryMap ??= ivory(own.map!);
      m.material = own;
    }
  });
  // Three.js retire les points des noms d'os : « handslot.r » devient « handslotr ».
  if (look.weapon) body.getObjectByName('handslotr')?.add(models[look.weapon].scene.clone());
  return body;
}
