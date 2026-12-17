# 네온 베이 (Neon Bay)

오픈월드 웹 게임. Netlify가 `public` 폴더를 그대로 배포합니다.

- `public/index.html` — 게임 본체
- `public/firebase-config.js` — 멀티플레이용 Firebase 설정
- `netlify.toml` — Netlify 설정 (빌드 명령 없음, publish = public)
- `database.rules.json` — Firebase Realtime Database 규칙
- `public/bar/` — 허풍 주점 (멀티플레이 카드 게임, `/bar/` 주소로 열림). 같은 Firebase의 `rooms/bluffbar-v1`을 사용합니다.
