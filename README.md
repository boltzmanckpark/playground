# 바이럴 놀이터 (viral-playground)

친구에게 보내면 답장 오는 **11가지 바이럴 미니앱** + **도전장 승패 배틀**.
외부 npm 패키지·서버·DB 없이 **HTML/CSS/ES Modules + Canvas** 만으로 동작합니다.

## 콘텐츠 (11종)

| # | 경로 | 카테고리 | 내용 |
|---|------|----------|------|
| 🏠 | `/` | — | 통합 허브 — 카테고리 필터(전체·🔥기록·💘커플·🎭테스트), 11개 카드, **내 최고 기록·트로피 대시보드**, 최근 결과(localStorage) |
| ⚡ | `/reaction/` | 🔥 기록·경쟁 | 반응속도 챌린지 — 5라운드 평균(ms), 부정출발 감지, 등급·상위 %, 도전장, 승패 카드 |
| 🎨 | `/color/` | 🔥 기록·경쟁 | 절대 색감 테스트 — 쿠쿠쿠베 방식 60초, 2×2→8×8 그리드, 단계마다 색차 12% 축소, 눈 나이·등급 |
| ⏱️ | `/stopwatch/` | 🔥 기록·경쟁 | 눈 감고 5.00초 / 10.00초 — 3초 뒤 숫자 블라인드, 3회 중 최고 오차(ms) |
| 🧠 | `/memory/` | 🔥 기록·경쟁 | 순간 기억력 넘버 — 3자리부터 자릿수 증가, 두뇌 나이·상위 % (Human Benchmark 분포) |
| 🍀 | `/luck/` | 🔥 기록·경쟁 | 광기 운빨 연승전 — 가위바위보 연승, 확률 1/2^N, 명예의 전당(localStorage) |
| 💘 | `/couple/` | 💘 커플·친구 | 2인 찐궁합 — 초대 링크(`?invite=`)로 각자 8문항, 실제 답변 1:1 비교 |
| 📝 | `/quiz/` | 💘 커플·친구 | 찐친 모의고사 — 내가 8문항 정답 출제(`?quiz=`) → 친구 채점 100점 만점, 오답 팩폭 리포트, 성적표 PNG |
| ⚖️ | `/balance/` | 💘 커플·친구 | 극한 밸런스 게임 — 매콤한 10문항(`?set=`), 성향 분석, 친구와 일치율 배틀 |
| 🧾 | `/receipt/` | 🎭 테스트·밈 | 2026 연말 결산 영수증 — 8개 항목 슬라이더 → 감열지 영수증 |
| 🎭 | `/personality/` | 🎭 테스트·밈 | 팩폭 성격 테스트 — 12문항 → 8유형, 자체 SVG 캐릭터 |
| 🧠 | `/brainrot/` | 🎭 테스트·밈 | 뇌구조·전생·운명짤 — 버블 다이어그램, 전생 직업, 행운템 |

## 공통 메커니즘 — 도전장 & 승패 배틀

- 기록형/대결형 게임은 모두 **도전장 링크**(`?challenge=Base64`)를 만듭니다.
  Base64(UTF-8) payload: `{ k: 앱키, n: 도전자 이름, s: 점수, l: 라벨, p: 상위%, x: 부가정보 }`
- 친구가 링크를 열면 상단에 **“🔥 ○○님의 기록: 231ms (상위 12%) — 이 기록에 도전!”** 배너가 뜨고,
  플레이가 끝나면 **WIN / LOSE / TIE** 판정 + 점수 차이가 표시됩니다.
- **승패 카드 PNG**(1080×1350, Canvas)에 두 사람 기록이 나란히 찍혀 저장됩니다.
- 2인 참여형(궁합·모의고사·밸런스)은 `?invite=` / `?quiz=` / `?set=` 로 참여하고,
  응시자가 만든 도전장에는 같은 시험지가 `x` 필드에 함께 담겨 다른 친구가 같은 문제로 붙습니다.
- 상위 % 표는 공개 분포를 근거로 합니다 — Human Benchmark 반응속도(중앙값 273ms)·숫자 기억력(중앙값 9자리), 쿠쿠쿠베 색감 구간(21~30 정상, 31+ 매의 눈).

## 공통 기능

- **PNG 카드 저장** — HTML5 Canvas 직접 드로잉, 1080×1350(대부분) / 1080×1920(영수증·성격).
- **공유·복원** — 모든 결과·도전장이 URL 쿼리(Base64/UTF-8)에 담겨 링크만으로 복원.
- **내 기록** — `localStorage`(`vp:best:v1`, `vp:recent:v1`, `vp:luck:hall:v1`)에 최고 기록·최근 결과·연승 명예의 전당. 허브 트로피 7종 자동 개방.
- **반응형** — 모바일 390×844 / 데스크톱 1920×1200 가로 넘침 0px.
- **개인정보** — 서버 없음. 모든 계산·저장은 브라우저 안에서만. 링크를 받은 사람은 그 안의 이름·점수를 볼 수 있습니다.

## 구조

```
viral-playground/
├─ index.html                  허브 (필터 + 트로피 대시보드)
├─ assets/css/base.css         디자인 시스템 + 허브
├─ assets/css/game.css         경쟁·도전장 게임 공통 UI
├─ assets/js/core.js           공통(앱 목록, 인코딩, 최근결과·최고기록, 공유, Canvas 헬퍼)
├─ assets/js/battle.js         도전장 파싱/생성, 상위 % 보간, WIN/LOSE 판정, 승패 카드
├─ assets/js/hub.js            허브 필터·대시보드·트로피
├─ reaction/ color/ stopwatch/ memory/ luck/     🔥 기록·경쟁 5종
├─ quiz/ balance/ couple/                        💘 커플·친구 3종
├─ receipt/ personality/ brainrot/               🎭 테스트·밈 3종
├─ scripts/serve.js            로컬 정적 서버(의존성 0)
├─ scripts/e2e.js              헤드리스 Chrome E2E (CDP 직결)
├─ scripts/probe.js            12개 페이지 로드·넘침 빠른 점검
├─ screenshots/               검증 스크린샷 + downloads/(실제 저장된 PNG)
└─ vercel.json                framework: null (정적 배포)
```

## 실행·검증

```bash
node scripts/serve.js                          # http://localhost:4173
node scripts/probe.js                          # 12페이지 로드·콘솔·넘침 빠른 점검
ONLY=desktop node scripts/e2e.js               # 데스크톱 1920×1200 (104 checks)
ONLY=mobile  node scripts/e2e.js               # 모바일 390×844 (68 checks)
BASE_URL=https://... ONLY=desktop node scripts/e2e.js   # 라이브 검증
```

E2E는 뷰포트별로 **모든 앱 완주 → 도전장 생성 → 도전장 URL을 실제로 열어 재도전 → WIN/LOSE 판정**,
Canvas PNG 실제 파일 다운로드(크기·해상도), 콘솔 에러 0건, 가로 넘침 0px를 확인하고
`e2e-<viewport>-result.json`(로컬) / `e2e-live-<viewport>-result.json`(라이브)에 기록합니다.

## 배포

`vercel deploy --temporary --yes` (Node.js v26 + Vercel CLI 68).
`vercel.json`의 `"framework": null`로 정적 사이트로 배포됩니다.
`screenshots/`, `scripts/`, `*.json` 결과 파일은 `.gitignore`·`.vercelignore`로 제외됩니다.
