// 크리스마스 모드: 눈, 케이크 위 트리, 접시 위 눈사람과 선물
import * as THREE from 'three';
import { TOP_SURFACE, MATERIALS, shadowed } from './cake.js';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const green = std(0x2f7d4f);
const red = std(0xd9364c);
const orange = std(0xff8c2b);
const dark = std(0x2b2b33);
const starMat = std(0xffd54a, { emissive: 0xffb400, emissiveIntensity: 0.8 });

function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  return m;
}

function createTree() {
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.14, 12), MATERIALS.chocolate, 0, 0.07));
  for (const [radius, height, y] of [[0.22, 0.32, 0.27], [0.18, 0.28, 0.43], [0.13, 0.25, 0.58]]) {
    tree.add(mesh(new THREE.ConeGeometry(radius, height, 24), green, 0, y));
  }
  const baubles = [red, starMat, MATERIALS.whiteChoco];
  const ball = new THREE.SphereGeometry(0.025, 12, 8);
  for (let i = 0; i < 12; i++) {
    const t = i / 12;
    const a = i * 2.4;
    const r = 0.19 * (1 - t) + 0.06;
    tree.add(mesh(ball, baubles[i % 3], Math.cos(a) * r, 0.2 + t * 0.42, Math.sin(a) * r));
  }
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.045 : 0.1;
    star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false });
  tree.add(mesh(starGeo, starMat, 0, 0.77, -0.015));
  tree.position.y = TOP_SURFACE;
  tree.scale.set(1.05, 1.35, 1.05); // 초 사이로 별이 보이게
  return tree;
}

// 정면(+z)을 바라보는 눈사람
function createSnowman() {
  const man = new THREE.Group();
  const snow = MATERIALS.cream;
  man.add(mesh(new THREE.SphereGeometry(0.15, 24, 18), snow, 0, 0.14));
  man.add(mesh(new THREE.SphereGeometry(0.105, 24, 18), snow, 0, 0.34));
  const eye = new THREE.SphereGeometry(0.015, 8, 8);
  man.add(mesh(eye, dark, -0.035, 0.37, 0.097), mesh(eye, dark, 0.035, 0.37, 0.097));
  const nose = mesh(new THREE.ConeGeometry(0.022, 0.09, 12), orange, 0, 0.34, 0.14);
  nose.rotation.x = Math.PI / 2;
  const scarf = mesh(new THREE.TorusGeometry(0.085, 0.025, 10, 32), red, 0, 0.265);
  scarf.rotation.x = Math.PI / 2;
  man.add(nose, scarf);
  man.add(mesh(new THREE.ConeGeometry(0.08, 0.17, 24), red, 0, 0.49));
  man.add(mesh(new THREE.SphereGeometry(0.03, 12, 8), snow, 0, 0.58));
  return man;
}

function createGift(body, ribbon) {
  const gift = new THREE.Group();
  gift.add(mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), body, 0, 0.09));
  gift.add(mesh(new THREE.BoxGeometry(0.205, 0.185, 0.045), ribbon, 0, 0.09));
  gift.add(mesh(new THREE.BoxGeometry(0.045, 0.19, 0.205), ribbon, 0, 0.09));
  const loop = new THREE.TorusGeometry(0.035, 0.012, 8, 16);
  gift.add(mesh(loop, ribbon, -0.032, 0.21), mesh(loop, ribbon, 0.032, 0.21));
  return gift;
}

// 케이크 둘레의 접시 위에 놓는다.
function onPlate(object, angle) {
  object.position.set(Math.sin(angle) * 2.2, 0, Math.cos(angle) * 2.2);
  object.rotation.y = angle;
  return object;
}

const SNOW_COUNT = 280;
const SNOW_TOP = 6;
const SNOW_BOTTOM = -1;

function createSnow() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);

  const positions = new Float32Array(SNOW_COUNT * 3);
  for (let i = 0; i < SNOW_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 1] = SNOW_BOTTOM + Math.random() * (SNOW_TOP - SNOW_BOTTOM);
    positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snow = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.09, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
  }));
  snow.raycast = () => {}; // 눈송이가 편지 클릭을 가로채지 않게
  snow.frustumCulled = false;
  return snow;
}

export function createChristmas(scene) {
  const props = shadowed(new THREE.Group().add(
    createTree(),
    onPlate(createSnowman(), 0.45),
    onPlate(createSnowman(), 3.6),
    onPlate(createGift(red, starMat), -0.5),
    onPlate(createGift(green, red), -0.68),
    onPlate(createGift(MATERIALS.whiteChoco, green), 2.4),
  ));
  const snow = createSnow();
  const group = new THREE.Group().add(props, snow);
  group.visible = false;
  scene.add(group);

  return {
    set(on) { group.visible = on; },
    /** dt: 초, time: ms, azimuth: 카메라가 돈 각도 */
    update(dt, time, azimuth) {
      if (!group.visible) return;
      snow.rotation.y = azimuth; // 눈은 카메라를 따라 돌려서 위에서 아래로만 내리게 한다.
      const position = snow.geometry.attributes.position;
      for (let i = 0; i < SNOW_COUNT; i++) {
        let y = position.getY(i) - dt * (0.07 + (i % 5) * 0.015);
        if (y < SNOW_BOTTOM) y = SNOW_TOP;
        position.setY(i, y);
        position.setX(i, position.getX(i) + Math.sin(time * 0.0004 + i) * dt * 0.025);
      }
      position.needsUpdate = true;
    },
  };
}
