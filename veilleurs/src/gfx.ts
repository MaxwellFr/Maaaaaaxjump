// Rendu commun aux trois scènes : couleurs de cinéma et halos lumineux, avec un mode léger.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const KEY = 'cendreval.gfx';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function createGfx(renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const size = new THREE.Vector2();
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const pass = new RenderPass(new THREE.Scene(), new THREE.Camera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 128), 0.5, 0.45, 0.8);
  composer.addPass(pass);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const chosen = read();
  let high = chosen !== 'leger';
  let slow = 0, frames = 0, width = 0, height = 0, ratio = 0;

  function apply() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1.5));
    ratio = 0;
  }
  apply();

  function fit() {
    renderer.getSize(size);
    const r = renderer.getPixelRatio();
    if (size.x === width && size.y === height && r === ratio) return;
    width = size.x; height = size.y; ratio = r;
    composer.setPixelRatio(r);
    composer.setSize(width, height);
  }

  return {
    get high() { return high; },
    set(value: boolean) {
      high = value;
      try { localStorage.setItem(KEY, value ? 'haute' : 'leger'); } catch { /* stockage interdit */ }
      apply();
      // Le canevas reprend sa taille au nouveau grain.
      renderer.getSize(size);
      renderer.setSize(size.x, size.y);
    },
    // Sans choix du joueur, un téléphone qui peine passe seul en mode léger.
    measure(dt: number) {
      if (!high || chosen || frames > 400) return;
      frames++;
      if (frames > 60 && dt > 0.034) slow++;
      if (slow > 90) this.set(false);
    },
    draw(scene: THREE.Scene, camera: THREE.Camera, strength = 0.5) {
      if (!high) return renderer.render(scene, camera);
      fit();
      pass.scene = scene;
      pass.camera = camera;
      bloom.strength = strength;
      composer.render();
    },
  };
}
export type Gfx = ReturnType<typeof createGfx>;
