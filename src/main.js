import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import '@fontsource/gaegu/400.css';
import './style.css';
import { createCake } from './cake.js';
import { createLetterDecoration } from './decorations.js';
import { store, isShared } from './store.js';
import { listenForBlow } from './blow.js';
import { createEffects } from './effects.js';
import { createChristmas } from './christmas.js';
import { createParty } from './party.js';

const DESIGNS = [
  { id: 'strawberry', name: '딸기 체크' },
  { id: 'kraft', name: '크라프트' },
  { id: 'manuscript', name: '원고지' },
  { id: 'night', name: '밤하늘' },
  { id: 'ribbon', name: '핑크 리본' },
];
const XMAS_DESIGNS = [
  { id: 'holly', name: '홀리' },
  { id: 'candy', name: '캔디케인' },
  { id: 'pine', name: '트리' },
  { id: 'snowday', name: '눈사람' },
  { id: 'giftwrap', name: '선물' },
];
const designId = (id) => ([...DESIGNS, ...XMAS_DESIGNS].some((d) => d.id === id) ? id : DESIGNS[0].id);
const $ = (selector) => document.querySelector(selector);

// ---------- 3D 장면 ----------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);

scene.add(new THREE.HemisphereLight(0xffffff, 0xf3d6da, 2.2));
const sun = new THREE.DirectionalLight(0xfff1e6, 1.5);
sun.position.set(4, 8, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -4;
sun.shadow.camera.right = sun.shadow.camera.top = 4;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const candleLight = new THREE.PointLight(0xffa040, 0, 7);
candleLight.position.set(0, 3.1, 0);
scene.add(candleLight);

scene.add(createCake());

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.8, 0);
controls.enablePan = false;
controls.enableDamping = true;
controls.minPolarAngle = 0.25;
controls.maxPolarAngle = 1.5;
controls.autoRotate = !reducedMotion;
controls.autoRotateSpeed = 1.2;

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  // 좁은 화면에서도 접시 전체가 보이도록 거리를 맞춘다.
  const distance = 10 * Math.max(1, 1.05 / camera.aspect);
  controls.minDistance = distance * 0.6;
  controls.maxDistance = distance * 1.4;
  const direction = camera.position.lengthSq()
    ? camera.position.clone().sub(controls.target).normalize()
    : new THREE.Vector3(0, 0.45, 1).normalize();
  camera.position.copy(controls.target).addScaledVector(direction, distance);
}
window.addEventListener('resize', resize);
resize();

// ---------- 편지 ↔ 장식 ----------
const decorations = new Map(); // letter.id -> { group, parts, flames, bornAt }

function placeDecoration(letter, delay = null) {
  const deco = createLetterDecoration(letter.slot);
  if (!deco) return;
  deco.group.userData.letterId = letter.id;
  deco.bornAt = delay === null ? null : performance.now() + delay;
  if (deco.bornAt !== null) deco.group.visible = false;
  scene.add(deco.group);
  decorations.set(letter.id, deco);
}

let letters = []; // 저장소가 알려준 최신 편지 목록

function updateCount() {
  const n = letters.length;
  $('#count').textContent = n
    ? `편지 ${n}통 · 초나 장식을 누르면 열려요`
    : '첫 번째 편지를 올려주세요';
  $('#list-open').textContent = `편지함 ${n}`;
}

// ---------- 편지 쓰기 ----------
const writeDialog = $('#write-dialog');
const writeForm = $('#write-form');
const writePaper = $('#write-paper');

function renderDesigns(designs) {
  $('#designs').replaceChildren();
  for (const { id, name } of designs) {
    const label = document.createElement('label');
    label.className = 'cursor-pointer text-center text-[15px]';
    label.innerHTML = `<input class="peer sr-only" type="radio" name="design" value="${id}"><span class="swatch paper ${id} mb-1 block h-12 rounded-lg p-0 outline-offset-1 peer-checked:outline-3 peer-checked:outline-berry peer-focus-visible:ring-4 peer-focus-visible:ring-cocoa/40"></span>${name}`;
    $('#designs').append(label);
  }
  writeForm.elements.design[0].checked = true;
  writePaper.className = `paper ${designs[0].id}`;
}
$('#designs').addEventListener('change', (e) => {
  writePaper.className = `paper ${e.target.value}`;
});

$('#write-open').addEventListener('click', () => writeDialog.showModal());

writeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(writeForm);
  const author = data.get('author').trim() || '익명';
  const content = data.get('content').trim();
  if (!content) return;

  const submit = writeForm.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true; // 저장하는 동안 두 번 올라가지 않게
  try {
    await store.add({ author, content, design: data.get('design') });
    writeForm.elements.content.value = '';
    writeForm.elements.author.value = '';
    writeDialog.close();
  } catch (error) {
    console.error(error);
    alert(isShared
      ? '편지를 올리지 못했어요. 잠시 후 다시 해주세요.'
      : '편지를 저장하지 못했어요. 브라우저 저장 공간을 확인해주세요.');
  } finally {
    submit.disabled = false;
  }
});

// ---------- 편지 읽기 / 목록 ----------
const readDialog = $('#read-dialog');
const listDialog = $('#list-dialog');
let openId = null;

function openLetter(id) {
  const letter = letters.find((l) => l.id === id);
  if (!letter) return;
  openId = id;
  $('#read-paper').className = `paper ${designId(letter.design)}`;
  $('#read-content').textContent = letter.content;
  $('#read-author').textContent = `From. ${letter.author}`;
  $('#read-date').textContent = new Date(letter.createdAt).toLocaleDateString('ko-KR');
  $('#read-delete').hidden = !letter.mine; // 남의 편지는 지울 수 없다.
  readDialog.showModal();
}

$('#read-delete').addEventListener('click', async () => {
  if (!confirm('이 편지를 삭제할까요? 되돌릴 수 없어요.')) return;
  try {
    await store.remove(openId);
    readDialog.close();
  } catch (error) {
    console.error(error);
    alert('삭제하지 못했어요. 잠시 후 다시 해주세요.');
  }
});

function span(className, text) {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  return el;
}

$('#list-open').addEventListener('click', () => {
  const items = [...letters].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map((letter) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn flex w-full items-center gap-2.5 rounded-xl text-left';
    button.append(
      span(`dot paper ${designId(letter.design)} size-6.5 flex-none rounded-md p-0`, ''),
      span('flex-none', letter.author),
      span('truncate opacity-70', letter.content),
    );
    button.addEventListener('click', () => {
      listDialog.close();
      openLetter(letter.id);
    });
    const li = document.createElement('li');
    li.append(button);
    return li;
  });
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'p-5 text-center opacity-60';
    li.textContent = '아직 편지가 없어요';
    items.push(li);
  }
  $('#letter-list').replaceChildren(...items);
  listDialog.showModal();
});

for (const button of document.querySelectorAll('[data-close]')) {
  button.addEventListener('click', () => button.closest('dialog').close());
}

// ---------- 회전 버튼 / 장식 클릭 ----------
const rotateToggle = $('#rotate-toggle');
function syncRotateToggle() {
  rotateToggle.textContent = controls.autoRotate ? '회전 멈추기' : '자동 회전';
  rotateToggle.setAttribute('aria-pressed', String(controls.autoRotate));
}
rotateToggle.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  syncRotateToggle();
});
syncRotateToggle();

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function letterAt(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  // 케이크에 가려진 장식은 눌리지 않게 장면 전체에서 가장 가까운 것을 본다.
  const hit = raycaster.intersectObjects(scene.children, true)
    .find((h) => !h.object.isSprite);
  for (let o = hit?.object; o; o = o.parent) {
    if (o.userData.letterId) return o.userData.letterId;
  }
  return null;
}

let down = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  // 드래그(회전)와 클릭을 구분한다.
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
  const id = letterAt(e);
  if (id) openLetter(id);
});
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons || e.pointerType !== 'mouse') return;
  canvas.style.cursor = letterAt(e) ? 'pointer' : 'grab';
});

// ---------- 촛불 끄기 ----------
const effects = createEffects(scene);
const blowToggle = $('#blow-toggle');
const blowPanel = $('#blow-panel');
const blowStatus = $('#blow-status');
const blowManual = $('#blow-manual');

let session = 0; // 취소하거나 새로 시작하면 늘어나서, 이전 작업이 스스로 멈춘다.
let stopListening = null;
let autoTimer = null;
let blown = 0; // 불어서 쌓인 시간(ms)

const allFlames = () => [...decorations.values()].flatMap((deco) => deco.flames);
const litFlames = () => allFlames().filter((flame) => !flame.userData.out);

function showPanel(message, manual = false) {
  blowPanel.classList.toggle('hidden', !message);
  blowPanel.classList.toggle('flex', Boolean(message));
  blowStatus.textContent = message;
  blowManual.classList.toggle('hidden', !manual);
}

function releaseMic() {
  stopListening?.();
  stopListening = null;
  clearInterval(autoTimer);
  autoTimer = null;
}

function syncBlowToggle(active = false) {
  const allOut = allFlames().length > 0 && litFlames().length === 0;
  blowToggle.textContent = active ? '그만하기' : allOut ? '다시 켜기' : '촛불 끄기';
}

function endSession(message = '') {
  session++;
  releaseMic();
  showPanel(message);
  syncBlowToggle();
}

function extinguish(count) {
  for (const flame of litFlames().slice(0, count)) {
    flame.userData.out = true;
    effects.smoke(flame.getWorldPosition(new THREE.Vector3()));
  }
  if (litFlames().length) return;
  endSession('🎉 축하해요! 🎉');
  effects.confetti();
  const finished = session;
  setTimeout(() => { if (session === finished) showPanel(''); }, 4000);
}

// 초가 많아도 1~2초 불면 다 꺼지게 한 번에 끄는 개수를 맞춘다.
const perStep = () => Math.max(1, Math.ceil(allFlames().length / 12));

function extinguishAutomatically() {
  releaseMic();
  showPanel('후~');
  autoTimer = setInterval(() => extinguish(perStep()), 120);
}

async function startBlowing() {
  const mine = ++session;
  blown = 0;
  syncBlowToggle(true);
  showPanel('마이크를 허용하면 후~ 불어서 끌 수 있어요', true);
  try {
    const stop = await listenForBlow((elapsed) => {
      if (session !== mine || autoTimer) return;
      blown += elapsed;
      while (blown >= 100 && session === mine) {
        blown -= 100;
        extinguish(perStep());
      }
    });
    // 권한 창이 떠 있는 동안 취소했거나 버튼으로 끄기를 누른 경우
    if (session !== mine || autoTimer) return stop();
    stopListening = stop;
    showPanel('마이크에 대고 후~ 불어보세요', true);
  } catch {
    if (session !== mine || autoTimer) return;
    showPanel('마이크를 쓸 수 없어요. 버튼으로 꺼주세요', true);
  }
}

blowToggle.addEventListener('click', () => {
  if (stopListening || autoTimer || blowToggle.textContent === '그만하기') return endSession();
  if (!allFlames().length) return endSession('먼저 편지를 올려 초를 켜주세요');
  if (!litFlames().length) {
    allFlames().forEach((flame) => { flame.userData.out = false; });
    return endSession();
  }
  startBlowing();
});
blowManual.addEventListener('click', extinguishAutomatically);
$('#write-open').addEventListener('click', () => endSession());
$('#list-open').addEventListener('click', () => endSession());

// ---------- 크리스마스 모드 ----------
const christmas = createChristmas(scene);
const party = createParty(scene);
const xmasToggle = $('#xmas-toggle');
const XMAS_KEY = 'strawberry-cake-christmas';

function setChristmas(on) {
  christmas.set(on);
  party.set(!on);
  renderDesigns(on ? XMAS_DESIGNS : DESIGNS);
  document.body.toggleAttribute('data-xmas', on);
  xmasToggle.setAttribute('aria-pressed', String(on));
  xmasToggle.textContent = on ? '🍓 기본 모드' : '🎄 크리스마스';
}
xmasToggle.addEventListener('click', () => {
  const on = !document.body.hasAttribute('data-xmas');
  localStorage.setItem(XMAS_KEY, on ? '1' : '');
  setChristmas(on);
});
setChristmas(localStorage.getItem(XMAS_KEY) === '1');

// ---------- 애니메이션 ----------
const DROP_MS = 900;
function easeOutBounce(t) {
  const n = 7.5625;
  const d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
}

let lastFrame = performance.now();
renderer.setAnimationLoop((now) => {
  const dt = Math.min(Math.max(now - lastFrame, 0) / 1000, 0.05);
  effects.update(dt);
  christmas.update(dt, now, controls.getAzimuthalAngle());
  party.update(dt, now, controls.getAzimuthalAngle());
  lastFrame = now;
  let flameCount = 0;
  for (const deco of decorations.values()) {
    let lit = true;
    if (deco.bornAt !== null) {
      const t = (now - deco.bornAt) / DROP_MS;
      deco.group.visible = t >= 0;
      const eased = easeOutBounce(THREE.MathUtils.clamp(t, 0, 1));
      for (const part of deco.parts) part.position.y = part.userData.baseY + (1 - eased) * 2;
      lit = t >= 1; // 내려앉은 뒤에 불이 켜진다.
      if (t >= 1) deco.bornAt = null;
    }
    deco.flames.forEach((flame, i) => {
      flame.visible = lit && !flame.userData.out;
      if (!flame.visible) return;
      const wave = Math.sin(now * 0.012 + flame.id + i) + Math.sin(now * 0.029 + flame.id * 3);
      flame.scale.set(1, 1 + wave * 0.07, 1);
      flameCount++;
    });
  }
  candleLight.intensity = Math.min(flameCount, 12) * 0.35;
  controls.update();
  renderer.render(scene, camera);
});

// ---------- 저장소와 맞추기 ----------
let loaded = false;

function sync(next) {
  letters = next;
  const ids = new Set(next.map((letter) => letter.id));
  for (const [id, deco] of decorations) {
    if (ids.has(id)) continue;
    scene.remove(deco.group);
    decorations.delete(id);
  }
  for (const letter of next) {
    // 처음 불러온 편지는 그대로 놓고, 새로 온 편지는 위에서 떨어뜨린다.
    if (!decorations.has(letter.id)) placeDecoration(letter, loaded ? 250 : null);
  }
  loaded = true;
  updateCount();
  syncBlowToggle(Boolean(stopListening || autoTimer));
}

$('#count').textContent = '편지를 불러오는 중…';
store.subscribe(sync).catch((error) => {
  console.error(error);
  $('#count').textContent = '편지를 불러오지 못했어요. 새로고침해 주세요';
});
