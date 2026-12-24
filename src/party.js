// 기본 모드 배경: 천천히 날리는 파스텔 컨페티 (촛불 끈 뒤 터지는 색종이는 effects.js)
import * as THREE from 'three';

const COUNT = 110;
const TOP = 6;
const BOTTOM = -3;
const COLORS = [0xff7fa8, 0x7fd0f5, 0xffd45c, 0xb99bf5, 0x80d6a4, 0xffffff];

const heart = new THREE.Shape();
heart.moveTo(0, -0.08);
heart.bezierCurveTo(-0.14, 0.02, -0.08, 0.12, 0, 0.05);
heart.bezierCurveTo(0.08, 0.12, 0.14, 0.02, 0, -0.08);

const star = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
  const r = i % 2 ? 0.035 : 0.085;
  star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
}

const SHAPES = [
  new THREE.PlaneGeometry(0.07, 0.13),
  new THREE.CircleGeometry(0.05, 16),
  new THREE.ShapeGeometry(heart),
  new THREE.ShapeGeometry(star),
];

export function createParty(scene) {
  const materials = COLORS.map((color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  const group = new THREE.Group();
  const pieces = Array.from({ length: COUNT }, (_, i) => {
    const mesh = new THREE.Mesh(SHAPES[i % SHAPES.length], materials[(i + Math.floor(i / SHAPES.length)) % materials.length]);
    // 케이크를 가리지 않도록 뒤쪽에만 흩뿌린다.
    mesh.position.set(
      (Math.random() - 0.5) * 12,
      BOTTOM + Math.random() * (TOP - BOTTOM),
      -2.8 - Math.random() * 3,
    );
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    mesh.raycast = () => {}; // 편지 클릭을 가로채지 않게
    group.add(mesh);
    return { mesh, x: mesh.position.x, speed: 0.3 + Math.random() * 0.25, spin: 0.8 + Math.random() * 1.4 };
  });
  scene.add(group);

  return {
    set(on) { group.visible = on; },
    /** dt: 초, time: ms, azimuth: 카메라가 돈 각도 */
    update(dt, time, azimuth) {
      if (!group.visible) return;
      group.rotation.y = azimuth;
      pieces.forEach(({ mesh, x, speed, spin }, i) => {
        mesh.position.y -= speed * dt;
        if (mesh.position.y < BOTTOM) mesh.position.y = TOP;
        mesh.position.x = x + Math.sin(time * 0.0006 + i) * 0.2;
        mesh.rotation.x += spin * dt;
        mesh.rotation.y += spin * dt * 0.7;
      });
    },
  };
}
