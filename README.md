# 바이럴 놀이터 (viral-playground)

친구에게 보내면 답장 오는 4가지 바이럴 미니앱을 한곳에서 즐기는 정적 웹앱.
외부 npm 패키지·서버·DB 없이 **HTML/CSS/ES Modules + Canvas** 만으로 동작합니다.

## 콘텐츠

| # | 경로 | 내용 |
|---|------|------|
| 🏠 | `/` | 통합 허브 — 4개 콘텐츠 카드(HOT/NEW), 빠른 전환 네비, 최근 결과(localStorage) |
| 🧾 | `/receipt/` | 2026 연말 결산 영수증 — 8개 항목 슬라이더 → 감열지 영수증(항목별 금액·팩폭, 총합, 총평, 행운 쿠폰, 바코드) |
| 💘 | `/couple/` | 2인 찐궁합 — A가 8문항 → 초대 링크(`?invite=Base64`) → B가 8문항 → 실제 답변 1:1 비교(점수·케미·갈등·추천 데이트), 가상 상대 모드 |
| 🎭 | `/personality/` | 팩폭 성격 테스트 — 12문항(진행률·뒤로가기) → 8유형, 자체 SVG 캐릭터, 팩폭 4개, 찰떡 궁합·상극 |
| 🧠 | `/brainrot/` | 뇌구조·전생·운명짤 — 이름+키워드 → 실시간 버블 다이어그램, 전생 직업, 운명 한 줄, 행운템. 다시 뽑기·문구 직접 수정 |

## 공통 기능

- **PNG 카드 저장** — HTML5 Canvas로 1080×1920(영수증·성격) / 1080×1350(궁합·뇌구조) 이미지를 직접 그려 저장. 외부 라이브러리 0개.
- **공유·복원** — 모든 결과가 URL 쿼리(Base64/UTF-8)에 담겨 링크 복사·붙여넣기만으로 동일 결과 복원. 궁합은 초대 링크로 2인이 실제로 참여.
- **반응형** — 모바일 390×844 / 데스크톱 1920×1200에서 가로 넘침 0px.
- **개인정보** — 서버 없음. 모든 계산·저장(localStorage)은 브라우저 안에서만.

## 구조

```
viral-playground/
├─ index.html                 허브
├─ assets/css/base.css        디자인 시스템 + 허브
├─ assets/js/core.js          공통(인코딩·최근결과·공유·Canvas 헬퍼)
├─ assets/js/hub.js
├─ receipt/{index.html,receipt.css,app.js}
├─ couple/{index.html,couple.css,app.js}
├─ personality/{index.html,personality.css,app.js}
├─ brainrot/{index.html,brainrot.css,app.js}
├─ scripts/serve.js           로컬 정적 서버(의존성 0)
├─ scripts/e2e.js             헤드리스 Chrome E2E (CDP 직결)
├─ screenshots/               검증 스크린샷 + downloads/(실제 저장된 PNG)
├─ e2e-result.json            로컬 검증 결과
├─ e2e-live-result.json       라이브 검증 결과
└─ vercel.json                framework: null (정적 배포)
```

## 실행·검증

```bash
node scripts/serve.js           # http://localhost:4173
node scripts/e2e.js             # 로컬 64개 체크 (Chrome 필요)
BASE_URL=https://... node scripts/e2e.js   # 라이브 검증
```

E2E는 데스크톱·모바일 두 뷰포트에서 4개 앱을 끝까지 완주하고,
초대 링크로 B가 참여한 합산 결과, Canvas PNG 실제 다운로드(파일 크기·해상도),
콘솔 에러 0건, 가로 넘침 0px를 확인합니다.

## 배포

`vercel deploy --temporary --yes` (Node.js v26 + Vercel CLI 68).
`vercel.json`의 `"framework": null`로 정적 사이트로 배포됩니다.
