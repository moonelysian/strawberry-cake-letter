# 딸기 케이크 편지함

편지를 올릴 때마다 2단 딸기 생크림케이크에 초와 장식이 늘어나는 Three.js 미니 프로젝트.

```bash
npm install
npm run dev
```

- 드래그로 회전, 휠로 확대/축소
- 초·장식(또는 편지함 목록)을 누르면 편지 열기
- 편지는 이 브라우저의 localStorage에만 저장 (`src/store.js`)
- 21통까지는 초 + 장식, 그다음부터는 옆면 하트

## 스타일 (Tailwind CSS v4)

- 레이아웃과 버튼: `index.html`, `src/main.js`의 유틸리티 클래스
- 색·글꼴, 공통 클래스(`btn`, `modal`): `src/style.css`
- 편지지 무늬: `src/paper.css`
- 3D(케이크·초·장식)는 Tailwind와 무관: `src/cake.js`, `src/decorations.js`

## 촛불 끄기

`촛불 끄기`를 누르고 마이크를 허용하면 불어서 끌 수 있다. 거절하면 버튼으로 끈다.
소리는 저장하거나 전송하지 않는다 (`src/blow.js`). 마이크는 `localhost`나 HTTPS에서만 동작한다.

## 크리스마스 모드

`🎄 크리스마스` 버튼으로 켜고 끈다. 선택은 브라우저에 기억된다 (`src/christmas.js`).
