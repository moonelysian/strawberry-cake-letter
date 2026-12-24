import * as THREE from 'three';
import {
  BOTTOM, TOP, TOP_SURFACE, LEDGE, MATERIALS,
  createStrawberry, createSwirl, shadowed,
} from './cake.js';

const CANDLE_COLORS = [0xff8fab, 0x8ecdf5, 0xffd166, 0xb8a1ff, 0x8fd8a8, 0xff9f6e];
const SPRINKLE_COLORS = [0xff5d8f, 0x4cc9f0, 0xffd60a, 0x9b5de5, 0x52b788];

const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
const candleMats = CANDLE_COLORS.map(std);
const sprinkleMats = SPRINKLE_COLORS.map(std);

const stickGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.5, 16);
const stripeGeo = new THREE.TorusGeometry(0.038, 0.008, 6, 20);
const wickGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.06, 6);
const wickMat = std(0x333333);
const flameGeo = new THREE.SphereGeometry(0.045, 16, 12);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa126 });
const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,190,80,0.55)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const glowMat = new THREE.SpriteMaterial({
  map: createGlowTexture(), depthWrite: false, blending: THREE.AdditiveBlending,
});

function createCandle(index) {
  const group = new THREE.Group();
  const stick = new THREE.Mesh(stickGeo, candleMats[index % candleMats.length]);
  stick.position.y = 0.25;
  group.add(stick);
  for (let i = 0; i < 4; i++) {
    const stripe = new THREE.Mesh(stripeGeo, MATERIALS.cream);
    stripe.position.y = 0.08 + i * 0.11;
    stripe.rotation.x = Math.PI / 2 + 0.35;
    group.add(stripe);
  }
  const wick = new THREE.Mesh(wickGeo, wickMat);
  wick.position.y = 0.53;
  group.add(wick);
  shadowed(group);

  const flame = new THREE.Group();
  const outer = new THREE.Mesh(flameGeo, flameMat);
  outer.scale.set(1, 1.9, 1);
  const inner = new THREE.Mesh(flameGeo, coreMat);
  inner.scale.set(0.55, 1, 0.55);
  inner.position.set(0, -0.015, 0.03);
  const glow = new THREE.Sprite(glowMat);
  glow.scale.setScalar(0.42);
  flame.add(outer, inner, glow);
  flame.position.y = 0.63;
  group.add(flame);
  group.userData.flame = flame;
  return group;
}

// ---------- 초 말고 추가되는 장식 ----------
function createChocolate(index) {
  const group = new THREE.Group();
  const mat = index % 2 ? MATERIALS.chocolate : MATERIALS.whiteChoco;
  const dot = index % 2 ? MATERIALS.whiteChoco : MATERIALS.chocolate;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 32), mat);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 0.14;
  const center = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 32), dot);
  center.position.set(0, 0.14, 0.022);
  const back = center.clone();
  back.position.z = -0.022;
  group.add(disc, center, back);
  return shadowed(group);
}

const sprinkleGeo = new THREE.CapsuleGeometry(0.014, 0.05, 4, 8);
function createSprinkleSwirl(index) {
  const group = new THREE.Group();
  group.add(createSwirl(1.15));
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4;
    const t = (i + 1) / 12;
    const s = new THREE.Mesh(sprinkleGeo, sprinkleMats[(index + i) % sprinkleMats.length]);
    const r = 0.2 * (1 - t) + 0.035;
    s.position.set(Math.cos(a) * r, 0.04 + t * 0.2, Math.sin(a) * r);
    s.rotation.set(a, i, 1.2);
    group.add(s);
  }
  return shadowed(group);
}

function createBerryOnCream() {
  const group = new THREE.Group();
  group.add(createSwirl(1));
  const berry = createStrawberry();
  berry.position.y = 0.11;
  berry.scale.setScalar(0.9);
  group.add(berry);
  return group;
}

function createMacaron(index) {
  const group = new THREE.Group();
  const shell = candleMats[index % candleMats.length];
  const geo = new THREE.SphereGeometry(0.14, 24, 16);
  for (const y of [0.065, 0.155]) {
    const half = new THREE.Mesh(geo, shell);
    half.scale.y = 0.38;
    half.position.y = y;
    group.add(half);
  }
  const filling = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 24), MATERIALS.cream);
  filling.position.y = 0.11;
  group.add(filling);
  return shadowed(group);
}

const DECORATIONS = [createSprinkleSwirl, createMacaron, createChocolate, createBerryOnCream];

const heartShape = new THREE.Shape();
heartShape.moveTo(0, -0.1);
heartShape.bezierCurveTo(-0.17, 0.02, -0.1, 0.15, 0, 0.06);
heartShape.bezierCurveTo(0.1, 0.15, 0.17, 0.02, 0, -0.1);
const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
  depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3,
});

// ---------- 자리 배치 ----------
// 초와 장식 자리를 번갈아 만들어 서로 겹치지 않게 한다.
function ring(radius, y, count, offset) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + offset;
    return { x: Math.cos(a) * radius, y, z: Math.sin(a) * radius, angle: a };
  });
}

function alternate(slots) {
  return [slots.filter((_, i) => i % 2 === 0), slots.filter((_, i) => i % 2 === 1)];
}

// 앞쪽(카메라 쪽)부터, 좌우로 골고루 퍼지도록 순서를 섞는다.
function spread(slots) {
  const order = [];
  const step = Math.max(1, Math.round(slots.length * 0.42));
  const used = new Set();
  let i = Math.round(slots.length / 4) % slots.length;
  while (order.length < slots.length) {
    while (used.has(i)) i = (i + 1) % slots.length;
    used.add(i);
    order.push(slots[i]);
    i = (i + step) % slots.length;
  }
  return order;
}

const rings = [
  ring(0.34, TOP_SURFACE, 6, 0.3),
  ring(0.68, TOP_SURFACE, 12, 0),
  ring(1.48, LEDGE, 24, 0.13),
].map(alternate);

const candleSlots = rings.flatMap(([candles]) => spread(candles));
const decoSlots = rings.flatMap(([, decos]) => spread(decos));

// 윗면이 가득 차면 옆면에 하트를 붙인다.
const sideSlots = [
  ...spread(ring(BOTTOM.radius + 0.02, BOTTOM.y + 0.82, 22, 0)),
  ...spread(ring(TOP.radius + 0.02, TOP.y + 0.68, 14, 0.2)),
  ...spread(ring(BOTTOM.radius + 0.02, BOTTOM.y + 0.26, 22, 0.14)),
  ...spread(ring(TOP.radius + 0.02, TOP.y + 0.24, 14, 0)),
];

/** slot 번호(0부터)에 해당하는 장식 묶음을 만든다. 자리가 없으면 null. */
export function createLetterDecoration(slot) {
  const group = new THREE.Group();
  const parts = [];
  const flames = [];

  if (slot < candleSlots.length) {
    const c = candleSlots[slot];
    const candle = createCandle(slot);
    candle.position.set(c.x, c.y, c.z);
    parts.push(candle);
    flames.push(candle.userData.flame);

    const d = decoSlots[slot];
    const deco = DECORATIONS[slot % DECORATIONS.length](slot);
    deco.position.set(d.x, d.y, d.z);
    deco.rotation.y = Math.PI / 2 - d.angle; // 바깥을 바라보게
    parts.push(deco);
  } else {
    const s = sideSlots[slot - candleSlots.length];
    if (!s) return null;
    const heart = shadowed(new THREE.Mesh(heartGeo, candleMats[slot % candleMats.length]));
    heart.position.set(s.x, s.y, s.z);
    heart.rotation.y = Math.PI / 2 - s.angle;
    parts.push(heart);
  }

  for (const part of parts) {
    part.userData.baseY = part.position.y;
    group.add(part);
  }
  return { group, parts, flames };
}
