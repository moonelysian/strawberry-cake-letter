// 촛불 연기와 색종이
import * as THREE from 'three';

const COLORS = [0xff5d8f, 0x4cc9f0, 0xffd60a, 0x9b5de5, 0x52b788, 0xff9f1c];
const confettiGeo = new THREE.PlaneGeometry(0.08, 0.13);
const confettiMats = COLORS.map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
const smokeGeo = new THREE.SphereGeometry(0.05, 8, 6);

export function createEffects(scene) {
  const particles = [];

  function add(mesh, props) {
    scene.add(mesh);
    particles.push({ mesh, age: 0, ...props });
  }

  return {
    smoke(position) {
      for (let i = 0; i < 3; i++) {
        const material = new THREE.MeshBasicMaterial({ color: 0x999999, transparent: true, depthWrite: false });
        const mesh = new THREE.Mesh(smokeGeo, material);
        mesh.position.copy(position);
        add(mesh, { type: 'smoke', age: -i * 0.15, life: 1.2 });
      }
    },

    confetti() {
      for (let i = 0; i < 260; i++) {
        const mesh = new THREE.Mesh(confettiGeo, confettiMats[i % confettiMats.length]);
        mesh.position.set(0, 3, 0);
        const angle = Math.random() * Math.PI * 2;
        const out = 0.4 + Math.random() * 2;
        add(mesh, {
          type: 'confetti',
          life: 3 + Math.random() * 1.5,
          velocity: new THREE.Vector3(Math.cos(angle) * out, 1.5 + Math.random() * 3.5, Math.sin(angle) * out),
          spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
        });
      }
    },

    /** dt: 초 단위 */
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        p.mesh.visible = p.age >= 0;
        if (p.age < 0) continue;
        if (p.type === 'smoke') {
          const t = p.age / p.life;
          p.mesh.position.y += dt * 0.35;
          p.mesh.position.x += Math.sin(p.age * 5) * dt * 0.08;
          p.mesh.scale.setScalar(1 + t * 1.8);
          p.mesh.material.opacity = Math.max(0, 0.45 * (1 - t));
        } else {
          p.velocity.y -= 4 * dt;
          p.velocity.multiplyScalar(1 - 0.9 * dt); // 공기 저항
          p.mesh.position.addScaledVector(p.velocity, dt);
          p.mesh.rotation.x += p.spin.x * dt;
          p.mesh.rotation.y += p.spin.y * dt;
          p.mesh.rotation.z += p.spin.z * dt;
        }
        if (p.age >= p.life) {
          scene.remove(p.mesh);
          if (p.type === 'smoke') p.mesh.material.dispose();
          particles.splice(i, 1);
        }
      }
    },
  };
}
