// Le punch des combats : arcs de lame, ondes de choc, colonnes de lumière, braises.
import * as THREE from 'three';

interface Flash { m: THREE.Mesh; life: number; max: number; grow: number; rise: number }

export function createImpact(scene: THREE.Scene) {
  const live: Flash[] = [];
  const arc = new THREE.RingGeometry(0.75, 1.25, 20, 1, -1.1, 2.2);
  const ring = new THREE.RingGeometry(0.82, 1, 40);
  const pillar = new THREE.CylinderGeometry(0.55, 0.75, 3.6, 16, 1, true);
  const material = (color: number, opacity: number) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

  function add(m: THREE.Mesh, max: number, grow = 0, rise = 0) {
    m.userData.opacity = (m.material as THREE.MeshBasicMaterial).opacity;
    scene.add(m);
    live.push({ m, life: max, max, grow, rise });
  }

  return {
    // Trace d'un coup au corps à corps, orientée vers la cible.
    slash(x: number, z: number, facing: number, color: number, size: number) {
      const m = new THREE.Mesh(arc, material(color, 0.85));
      m.rotation.set(-Math.PI / 2, 0, facing - Math.PI / 2);
      m.position.set(x + Math.sin(facing) * 0.35, 0.85, z + Math.cos(facing) * 0.35);
      m.scale.setScalar(size);
      add(m, 0.2, 2.2);
    },
    shockwave(x: number, z: number, color: number, size: number, max = 0.45) {
      const m = new THREE.Mesh(ring, material(color, 0.9));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.07, z);
      m.scale.setScalar(size * 0.25);
      add(m, max, (size * 0.75) / max);
    },
    // Colonne de lumière d'un héros qui lance sa compétence.
    cast(x: number, z: number, color: number) {
      const m = new THREE.Mesh(pillar, material(color, 0.45));
      m.position.set(x, 1.8, z);
      add(m, 0.55, 0.5, 1.2);
      this.shockwave(x, z, color, 2.8, 0.5);
    },
    update(dt: number) {
      for (let i = live.length - 1; i >= 0; i--) {
        const f = live[i];
        f.life -= dt;
        f.m.scale.addScalar(f.grow * dt);
        f.m.position.y += f.rise * dt;
        (f.m.material as THREE.MeshBasicMaterial).opacity = f.m.userData.opacity * Math.max(0, f.life / f.max);
        if (f.life <= 0) { scene.remove(f.m); (f.m.material as THREE.Material).dispose(); live.splice(i, 1); }
      }
    },
    clear() {
      for (const f of live) { scene.remove(f.m); (f.m.material as THREE.Material).dispose(); }
      live.length = 0;
    },
  };
}

// Braises qui montent autour du combat.
export function createEmbers(scene: THREE.Scene, count = 70) {
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) base.set([(Math.random() - 0.5) * 24, Math.random() * 4, (Math.random() - 0.5) * 11], i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xffa13d, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  points.frustumCulled = false;
  scene.add(points);
  return {
    update(x: number, time: number, color: number, visible: boolean) {
      points.visible = visible;
      if (!visible) return;
      points.position.x = x;
      (points.material as THREE.PointsMaterial).color.set(color);
      const p = geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) {
        p.setXYZ(i, base[i * 3] + Math.sin(time * 0.7 + i) * 0.3, (base[i * 3 + 1] + time * (0.25 + (i % 5) * 0.08)) % 4, base[i * 3 + 2]);
      }
      p.needsUpdate = true;
    },
  };
}
