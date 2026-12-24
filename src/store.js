// 편지 저장소. 서버 저장으로 바꿀 때는 이 파일만 교체하면 된다.
// (그때는 함수들을 async로 바꾸고 호출부에 await를 붙인다.)
const KEY = 'strawberry-cake-letters';

export function loadLetters() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function save(letters) {
  localStorage.setItem(KEY, JSON.stringify(letters));
}

export function addLetter({ author, content, design }) {
  const letters = loadLetters();
  // 지운 자리는 다시 쓰고, 남은 장식은 제자리에 있게 한다.
  const used = new Set(letters.map((l) => l.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  const letter = {
    id: crypto.randomUUID(),
    author,
    content,
    design,
    slot,
    createdAt: Date.now(),
  };
  save([...letters, letter]);
  return letter;
}

export function removeLetter(id) {
  save(loadLetters().filter((l) => l.id !== id));
}
