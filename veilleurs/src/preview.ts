// Les héros dans les menus : un aperçu animé et des portraits.
import * as THREE from 'three';
import type { Figure as HeroKind } from './looks.ts';
import { LOOKS, buildBody } from './looks.ts';
import type { Models } from './models.ts';

export function createPreview(models: Models) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x39406a, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

  let body: THREE.Object3D | undefined, mixer: THREE.AnimationMixer | undefined, shown: HeroKind | undefined;
  function set(kind: HeroKind) {
    if (body) scene.remove(body);
    shown = kind;
    body = buildBody(kind, models);
    scene.add(body);
    mixer = new THREE.AnimationMixer(body);
    const idle = THREE.AnimationClip.findByName(models[LOOKS[kind].model].animations, 'Idle')!;
    mixer.clipAction(idle).play();
    mixer.update(0.4);
  }

  function frame(width: number, height: number, distance: number, look: number) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.set(0, look + 0.5, distance);
    camera.lookAt(0, look, 0);
    camera.updateProjectionMatrix();
  }

  // Un portrait est une photo du buste, prise une seule fois.
  const portraits = new Map<HeroKind, string>();
  function portrait(kind: HeroKind): string {
    let url = portraits.get(kind);
    if (!url) {
      const previous = shown;
      set(kind);
      body!.rotation.y = 0.35;
      frame(128, 128, 4.6, 1.55);
      renderer.render(scene, camera);
      url = renderer.domElement.toDataURL('image/png');
      portraits.set(kind, url);
      if (previous) set(previous);
    }
    return url;
  }

  const canvas = renderer.domElement;
  let time = 0;
  // Dessine l'aperçu animé tant que son cadre est à l'écran.
  function animate(dt: number) {
    const holder = canvas.parentElement;
    if (!holder || !shown || !holder.clientWidth) return;
    time += dt;
    mixer!.update(dt);
    body!.rotation.y = Math.sin(time * 0.6) * 0.6;
    frame(holder.clientWidth, holder.clientHeight, 6.4, 1.1);
    renderer.render(scene, camera);
  }

  return {
    portrait,
    animate,
    show(holder: HTMLElement, kind: HeroKind) {
      if (shown !== kind) set(kind);
      holder.appendChild(canvas);
    },
  };
}
export type Preview = ReturnType<typeof createPreview>;
