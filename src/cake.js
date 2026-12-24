import * as THREE from 'three';

// 케이크 치수. 장식 자리 계산에도 같이 쓴다.
export const BOTTOM = { radius: 1.9, y: 0, height: 1.05 };
export const TOP = { radius: 1.2, y: 1.05, height: 0.9 };
export const TOP_SURFACE = TOP.y + TOP.height;
export const LEDGE = BOTTOM.y + BOTTOM.height;

const std = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.65, ...extra });

export const MATERIALS = {
  cream: std(0xfffaf3, { roughness: 0.8 }),
  sponge: std(0xf3cf84),
  berry: std(0xe5243b, { roughness: 0.35 }),
  berryInside: std(0xff8a94, { roughness: 0.5 }),
  seed: std(0xffe08a),
  leaf: std(0x3f9b4b),
  chocolate: std(0x5a3020, { roughness: 0.4 }),
  whiteChoco: std(0xfff0d0, { roughness: 0.4 }),
  porcelain: std(0xf4eef2, { roughness: 0.25 }),
  gold: std(0xd9b15f, { roughness: 0.3, metalness: 0.7 }),
};

export function shadowed(object) {
  object.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return object;
}

function mesh(geometry, material, y = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.y = y;
  return m;
}

// ---------- 딸기 ----------
const berryProfile = [
  [0, 0], [0.07, 0.015], [0.125, 0.08], [0.155, 0.17],
  [0.15, 0.24], [0.11, 0.29], [0, 0.3],
].map(([x, y]) => new THREE.Vector2(x, y));
// 딸기는 뾰족한 끝이 위로 가게 올린다.
const berryGeo = new THREE.LatheGeometry(
  berryProfile.map((p) => new THREE.Vector2(p.x, 0.3 - p.y)).reverse(),
  24,
);
const seedGeo = new THREE.SphereGeometry(0.01, 6, 6);
const leafGeo = new THREE.SphereGeometry(0.07, 8, 6);

export function createStrawberry() {
  const group = new THREE.Group();
  group.add(mesh(berryGeo, MATERIALS.berry));
  for (const [radius, y, count] of [[0.152, 0.11, 9], [0.135, 0.19, 8], [0.085, 0.25, 5]]) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + y * 20;
      const seed = mesh(seedGeo, MATERIALS.seed, y);
      seed.position.x = Math.cos(a) * radius;
      seed.position.z = Math.sin(a) * radius;
      group.add(seed);
    }
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leaf = mesh(leafGeo, MATERIALS.leaf, 0.015);
    leaf.scale.set(1.5, 0.22, 0.65);
    leaf.position.x = Math.cos(a) * 0.1;
    leaf.position.z = Math.sin(a) * 0.1;
    leaf.rotation.y = -a;
    group.add(leaf);
  }
  return shadowed(group);
}

// ---------- 짤주머니 크림 ----------
function createSwirlGeometry() {
  const geo = new THREE.ConeGeometry(0.15, 0.22, 48, 10);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const t = (v.y + 0.11) / 0.22; // 0(바닥) ~ 1(꼭대기)
    const angle = Math.atan2(v.z, v.x);
    const ridge = 1 + 0.22 * Math.sin(angle * 8 + t * 7);
    const bulge = ridge * (1 + 0.35 * Math.sin(t * Math.PI));
    pos.setXYZ(i, v.x * bulge, v.y + 0.11, v.z * bulge);
  }
  geo.computeVertexNormals();
  return geo;
}
export const swirlGeo = createSwirlGeometry();

export function createSwirl(scale = 1) {
  const swirl = mesh(swirlGeo, MATERIALS.cream);
  swirl.scale.setScalar(scale);
  return shadowed(swirl);
}

// ---------- 케이크 본체 ----------
const SPONGE_BAND = 0.4; // 옆면에 보이는 빵(시트) 층의 높이
function createTier({ radius, y, height }) {
  const group = new THREE.Group();
  const bevel = 0.12;
  const points = [new THREE.Vector2(0, 0), new THREE.Vector2(radius, 0)];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    points.push(new THREE.Vector2(
      radius - bevel + Math.cos(a) * bevel,
      height - bevel + Math.sin(a) * bevel,
    ));
  }
  points.push(new THREE.Vector2(0, height));
  group.add(mesh(new THREE.LatheGeometry(points, 96), MATERIALS.cream));

  // 옆면의 샌드 층: 시트 + 딸기 단면
  const bandY = height * 0.48;
  group.add(mesh(new THREE.CylinderGeometry(radius + 0.006, radius + 0.006, SPONGE_BAND, 96, 1, true), MATERIALS.sponge, bandY));
  group.add(mesh(new THREE.CylinderGeometry(radius + 0.012, radius + 0.012, 0.085, 96, 1, true), MATERIALS.cream, bandY));
  const slices = Math.round(radius * 14);
  const sliceGeo = new THREE.SphereGeometry(0.075, 16, 10);
  const coreGeo = new THREE.SphereGeometry(0.038, 12, 8);
  for (let i = 0; i < slices; i++) {
    const a = (i / slices) * Math.PI * 2;
    const slice = new THREE.Group();
    const outer = mesh(sliceGeo, MATERIALS.berry);
    outer.scale.set(1.25, 0.8, 0.3);
    const core = mesh(coreGeo, MATERIALS.berryInside);
    core.scale.set(1.25, 0.75, 0.3);
    core.position.z = 0.016;
    slice.add(outer, core);
    slice.position.set(Math.sin(a) * (radius + 0.008), bandY, Math.cos(a) * (radius + 0.008));
    slice.rotation.y = a;
    group.add(slice);
  }

  group.position.y = y;
  return group;
}

function pipingRing(radius, y, count, scale) {
  const group = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const swirl = createSwirl(scale);
    swirl.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    swirl.rotation.y = a;
    group.add(swirl);
  }
  return group;
}

function createStand() {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(2.4, 2.32, 0.12, 96), MATERIALS.porcelain, -0.06));
  const rim = mesh(new THREE.TorusGeometry(2.39, 0.028, 12, 128), MATERIALS.gold, 0);
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  group.add(mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.7, 48), MATERIALS.porcelain, -0.47));
  group.add(mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.12, 64), MATERIALS.porcelain, -0.86));
  return group;
}

export function createCake() {
  const cake = new THREE.Group();
  cake.add(createStand(), createTier(BOTTOM), createTier(TOP));
  cake.add(pipingRing(BOTTOM.radius - 0.13, LEDGE - 0.02, 44, 0.85));
  cake.add(pipingRing(BOTTOM.radius + 0.05, 0, 52, 0.85));
  cake.add(pipingRing(TOP.radius - 0.13, TOP_SURFACE - 0.02, 30, 0.8));
  cake.add(pipingRing(TOP.radius + 0.04, LEDGE, 40, 0.6));

  // 기본 딸기: 윗단 가장자리 크림 위
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 12;
    const berry = createStrawberry();
    berry.position.set(Math.cos(a) * 0.96, TOP_SURFACE + 0.06, Math.sin(a) * 0.96);
    berry.rotation.y = -a;
    cake.add(berry);
  }
  return shadowed(cake);
}
