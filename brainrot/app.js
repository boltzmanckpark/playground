import {
  $, $$, loadApp, b64e, b64d, absoluteUrl, copyText, toast, saveRecent,
  makeCard, downloadCard, roundRect, setFont, wrapLines, mulberry32, hashStr, CARD_FONT,
} from '../assets/js/core.js';

loadApp('brainrot');

/* ---------------------------------------------------------------
   키워드별 뇌 재료
   --------------------------------------------------------------- */
const PRESETS = {
  연말정산: ['13월의 월급', '카드 실적', '환급금 계산기', '지출 기록', '포인트 몰아쓰기', '영수증 사진첩'],
  월급루팡: ['월급날의 다짐', '배달 앱 비교', '이직 공고', '점심 메뉴', '커피값 계산', '적금 앱'],
  다이어트: ['치팅데이', '홈트 3일차', '몸무게 기록', '단백질 챙기기', '야식 참기', '운동복 장바구니'],
  환율: ['달러 환율', '환전 타이밍', '해외 직구', '주식 계좌', '경제 유튜브', '환율 알림'],
  소개팅: ['카톡 답장', '첫인상', '옷장 정리', '데이트 코스', '프로필 사진', '썸 온도'],
  이직: ['채용 공고', '이력서 수정', '연봉 협상', '재택근무', '사직서 상상', '점심시간'],
  주식: ['수익률 확인', '손절 고민', '장 마감', '커뮤니티 눈팅', '배당금', '계좌 비밀번호'],
  아이돌: ['포토카드', '굿즈', '콘서트 예매', '직캠', '팬레터', '앨범 트랙리스트'],
  커피: ['아이스 아메리카노', '카페인 반감기', '원두', '텀블러', '카페 스탬프', '디카페인 고민'],
  롤토체스: ['메타 조합', '리롤', '아이템 조합', '등수', '새벽 랭크', '패치 노트'],
  드라마: ['정주행', '다음 화 예고', '배우 검색', 'OST', '스포 참기', '새벽 3시'],
  운동: ['헬스장 등록', '3대 운동', '단백질', '런닝머신', '운동복', '다음 주 월요일'],
};

const GENERIC = (kw) => [
  `${kw} 검색 중`, `${kw} 유튜브`, `${kw} 생각하다 잠`, `${kw} 장바구니`,
  '내일의 나', '월급날의 다짐', '숏폼 3시간', '배달 앱 비교', '폰 배터리 3%',
  '새벽 감성', '인간관계 정리', '잘 때 제일 창의적', '카톡 답장 미루기',
  '괜히 비교하기', '갑자기 청소', '아무 계획 없는 주말', '편의점 2차',
];

const LIFE = [
  '조선 한양 야근 기록 담당 서기', '고려 시대 단톡방 관리인', '중세 성문 개폐 담당',
  '프랑스 혁명 현장 중계 기자', '나폴레옹 모자 관리인', '1920년대 재즈바 피아노맨',
  '달 착륙 중계 아나운서', '첫 냉장고 시식 담당', '신라 화랑 옷장 정리 담당',
  '로마 목욕탕 온도 관리자', '임진왜란 통역병', '조선 시대 장바구니 검사원',
  '백제 궁궐 뒷담화 총책임자', '대항해 시대 항해 일지 정리 담당', '앵글로색슨 양털 회계사',
  '고대 이집트 파피루스 스캔 담당', '{kw} 전도사', '조선 시대 야식 배달원',
  '빅토리아 시대 초대장 서기', '우주 정거장 청소 담당',
];

const FATES = [
  '오늘 {kw} 관련 검색어가 밤 11시에 터집니다.',
  '{kw} 생각하다가 새벽 2시에 다른 걸 사게 됩니다.',
  '누군가 당신에게 {kw}를 물어볼 예정. 대답은 준비돼 있나요?',
  '오늘 {kw}에 쓸 돈이 내일의 당신을 괴롭힙니다.',
  '{kw} 때문에 시작한 대화가 인생을 바꿉니다. 아마도.',
  '점심 메뉴를 고르다 {kw}까지 고민하게 되는 하루.',
  '오늘은 {kw}를 미루면 미룰수록 더 커집니다.',
  '{kw} 관련 알림이 울립니다. 무시하면 두 번 울립니다.',
  '오늘 {kw}로 웃는 사람이 최소 한 명 있습니다.',
  '당신의 {kw} 지식이 어딘가에서 쓸모 있게 됩니다. 오늘은 아닐 수도.',
  '카톡을 열면 {kw} 얘기가 있습니다. 답장은 3분 안에.',
  '{kw}를 검색하지 않기로 한 결심, 오늘 밤에 깨집니다.',
  '오늘 {kw}와 관련된 좋은 소식이 은근히 옵니다.',
  '{kw}를 고민하던 시간이 사실은 휴식이었습니다.',
  '누군가 당신의 {kw} 취향을 부러워합니다.',
  '오늘 {kw}에 한 번 더 손대면 내일이 편해집니다.',
];

const ITEMS = [
  '3색 형광펜', '깨진 우산', '식은 아메리카노', '배터리 3% 남은 폰',
  '한 장 남은 화장지', '잃어버린 왼쪽 양말', '카페 스탬프 9개', '이어폰 한쪽',
  '무료 배달 쿠폰', '반쯤 남은 생수', '2024년 다이어리', '교통카드 잔액 400원',
  '편의점 1+1', '새벽 도시락', '오래된 텀블러', '충전기 없는 보조배터리',
  '안 읽은 책 한 권', '새 스티커', '포장 안 뜯은 택배', '지하철 2호선 노선도',
];

const TONES = [
  { fill: '#FFC542', edge: '#E39A00', text: '#2b1a00' },
  { fill: '#B49CFF', edge: '#8A6BFF', text: '#1a1030' },
  { fill: '#6EF3B6', edge: '#2BB783', text: '#04251a' },
  { fill: '#FF9DBB', edge: '#F0658F', text: '#2c0a16' },
  { fill: '#6CC8FF', edge: '#2F9BD8', text: '#062133' },
  { fill: '#FFD98E', edge: '#E5AE45', text: '#2b1a00' },
];

/* ---------------------------------------------------------------
   상태 · 생성
   --------------------------------------------------------------- */
let model = { name: '', keyword: '', seed: 0, o: {} };
let built = null;

const CENTER = { x: 500, y: 410, r: 138 };
const ANG = [-90, -30, 30, 90, 150, 210];

function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function wrapLabel(text, maxChars) {
  const words = String(text).split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (`${cur} ${w}`.length <= maxChars) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function bubbleMetrics(label, r) {
  const base = Math.min(32, Math.max(15, r * 0.2));
  let maxChars = Math.max(4, Math.floor((r * 1.62) / base));
  let lines = wrapLabel(label, maxChars).slice(0, 3);
  const longest = Math.max(1, ...lines.map((l) => l.length));
  let fs = Math.min(base, (r * 1.72) / (longest * 1.02));
  fs = Math.max(13, fs);
  return { fs, lines };
}

function build() {
  const kw = (model.keyword || '').trim() || '아무 생각';
  const name = (model.name || '').trim();
  const rand = mulberry32(hashStr(`${name}|${kw}|${model.seed}`));
  const specific = PRESETS[kw] || [];
  const pool = [...specific, ...GENERIC(kw)];
  const picked = shuffle(pool, rand).slice(0, 6);

  const bubbles = picked.map((label, i) => {
    const a = ((ANG[i] + (rand() * 14 - 7)) * Math.PI) / 180;
    const rx = 348 + rand() * 16;
    const ry = 268 + rand() * 12;
    const weight = 0.72 + rand() * 0.42;
    const r = Math.round((i % 2 === 0 ? 94 : 84) * weight + 12);
    let x = CENTER.x + Math.cos(a) * rx;
    let y = CENTER.y + Math.sin(a) * ry;
    x = Math.max(r + 8, Math.min(1000 - r - 8, x));
    y = Math.max(r + 8, Math.min(820 - r - 8, y));
    const tone = TONES[i % TONES.length];
    const override = model.o.labels ? model.o.labels[i] : '';
    const text = (override || label).slice(0, 24);
    const m = bubbleMetrics(text, r);
    return { x, y, r, text, tone, fs: m.fs, lines: m.lines, depth: i % 3 };
  });

  const centerLen = kw.length;
  const cm = bubbleMetrics(kw, CENTER.r);

  const pickText = (list, fallback) => {
    const v = list[Math.floor(rand() * list.length) % list.length] || fallback;
    return v.replace(/\{kw\}/g, kw);
  };

  return {
    name,
    keyword: kw,
    center: { ...CENTER, text: kw, lines: cm.lines, fs: Math.min(34, cm.fs * 1.18), len: centerLen },
    bubbles,
    life: model.o.life || pickText(LIFE, LIFE[0]),
    fate: model.o.fate || pickText(FATES, FATES[0]),
    item: model.o.item || pickText(ITEMS, ITEMS[0]),
    seed: model.seed,
  };
}

/* ---------------------------------------------------------------
   SVG 렌더
   --------------------------------------------------------------- */
function svgBubble(cx, cy, r, bg, edge, textLines, fs, weight, idx) {
  const lineH = fs * 1.18;
  const startY = cy - ((textLines.length - 1) * lineH) / 2;
  const tspans = textLines
    .map((line, i) => `<tspan x="${cx}" y="${startY + i * lineH}">${escapeXml(line)}</tspan>`)
    .join('');
  return `
    <g class="bubble-group" style="animation-delay:${-0.4 * idx}s">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" stroke="${edge}" stroke-width="${weight}" opacity="0.97"/>
      <circle cx="${cx - r * 0.3}" cy="${cy - r * 0.38}" r="${r * 0.32}" fill="#ffffff" opacity="0.22"/>
      <text class="bubble-text" font-size="${fs.toFixed(1)}">${tspans}</text>
    </g>`;
}

function escapeXml(s) {
  return String(s).replace(/[<>&"']/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[ch]));
}

function brainSvg(m) {
  const links = m.bubbles
    .map((b) => `<line x1="${m.center.x}" y1="${m.center.y}" x2="${b.x}" y2="${b.y}" stroke="#ffffff" stroke-opacity="0.07" stroke-width="3" stroke-dasharray="6 10"/>`)
    .join('');
  const sat = m.bubbles.map((b, i) => svgBubble(b.x, b.y, b.r, b.tone.fill, b.tone.edge, b.lines, b.fs, 3, i + 1)).join('');
  const center = svgBubble(m.center.x, m.center.y, m.center.r, '#FFD98E', '#FFB300', m.center.lines, m.center.fs, 6, 0);
  return `<svg viewBox="0 0 1000 820" role="img" aria-label="${escapeXml(m.keyword)} 뇌구조">
    <g>${links}</g>
    ${sat}
    ${center}
  </svg>`;
}

/* ---------------------------------------------------------------
   결과 렌더
   --------------------------------------------------------------- */
function renderPreview() {
  const m = build();
  $('#previewSvg').innerHTML = brainSvg(m);
  $('#previewHint').textContent = m.keyword === '아무 생각' ? '키워드를 넣으면 뇌가 채워져요' : `“${m.keyword}” 뇌 미리보기`;
}

function renderResult({ shared = false } = {}) {
  built = build();
  $('#brainTitle').textContent = `${built.name || '나'}의 뇌구조`;
  $('#brainSub').textContent = `요즘 머릿속은 “${built.keyword}”로 가득 · ${new Date().getFullYear()}.${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  $('#brainSvg').innerHTML = brainSvg(built);
  $('#lifeText').textContent = built.life;
  $('#fateText').textContent = built.fate;
  $('#itemText').textContent = built.item;
  $('#sharedBanner').classList.toggle('hidden', !shared);
  if (shared) $('#sharedBanner').textContent = '친구가 만든 뇌구조를 보고 있어요. 내 뇌로 다시 뽑아도 됩니다.';

  const url = shareUrlFor();
  $('#shareUrl').value = url;
  window.__lastShareUrl = url;
  buildEditPanel();
  window.__brainrot = {
    name: built.name,
    keyword: built.keyword,
    bubbles: built.bubbles.length,
    life: built.life,
    fate: built.fate,
    item: built.item,
    seed: model.seed,
    shareUrl: url,
    svgNodes: document.querySelectorAll('#brainSvg circle').length,
  };

  saveRecent({
    app: 'brainrot',
    title: `${built.name || '나'}의 뇌구조 · ${built.keyword}`,
    sub: `${built.life} · 행운템 ${built.item}`,
    url,
  });

  renderCard(built).catch((err) => console.error('카드 생성 실패', err));
  history.replaceState(null, '', url);
  window.__brainrotReady = true;
}

function shareUrlFor() {
  return absoluteUrl('/brainrot/', { m: b64e({ n: model.name, k: model.keyword, s: model.seed, o: model.o }) });
}

function show(view) {
  ['formView', 'resultView'].forEach((id) => document.getElementById(id).classList.toggle('hidden', id !== view));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  window.__stage = view;
}

/* ---------------------------------------------------------------
   편집 패널
   --------------------------------------------------------------- */
let editOpen = false;

function buildEditPanel() {
  if (!built) return;
  const panel = $('#editPanel');
  const rows = built.bubbles
    .map(
      (b, i) => `
      <div class="edit-row">
        <label for="ed-b${i}">버블 ${i + 1}</label>
        <input class="input" id="ed-b${i}" data-kind="label" data-i="${i}" type="text" maxlength="24" value="${escapeXml(b.text)}" />
      </div>`
    )
    .join('');
  panel.innerHTML = `
    ${rows}
    <div class="edit-row edit-row--wide">
      <label for="ed-life">전생 직업</label>
      <input class="input" id="ed-life" data-kind="life" type="text" maxlength="40" value="${escapeXml(built.life)}" />
    </div>
    <div class="edit-row edit-row--wide">
      <label for="ed-fate">오늘의 운명 한 줄</label>
      <input class="input" id="ed-fate" data-kind="fate" type="text" maxlength="60" value="${escapeXml(built.fate)}" />
    </div>
    <div class="edit-row edit-row--wide">
      <label for="ed-item">행운템</label>
      <input class="input" id="ed-item" data-kind="item" type="text" maxlength="30" value="${escapeXml(built.item)}" />
    </div>`;

  $$('#editPanel input').forEach((input) => {
    input.addEventListener('input', () => {
      const kind = input.dataset.kind;
      if (kind === 'label') {
        model.o.labels = model.o.labels || [];
        model.o.labels[Number(input.dataset.i)] = input.value;
      } else {
        model.o[kind] = input.value;
      }
      applyEdits();
    });
  });
}

let editTimer = null;
function applyEdits() {
  clearTimeout(editTimer);
  editTimer = setTimeout(() => {
    built = build();
    $('#brainSvg').innerHTML = brainSvg(built);
    $('#lifeText').textContent = built.life;
    $('#fateText').textContent = built.fate;
    $('#itemText').textContent = built.item;
    const url = shareUrlFor();
    $('#shareUrl').value = url;
    window.__lastShareUrl = url;
    window.__brainrot = { ...(window.__brainrot || {}), ...{ life: built.life, fate: built.fate, item: built.item, shareUrl: url } };
    renderCard(built).catch(() => {});
  }, 180);
}

/* ---------------------------------------------------------------
   Canvas 카드 (1080×1350)
   --------------------------------------------------------------- */
async function renderCard(m) {
  const W = 1080;
  const H = 1350;
  return makeCard({
    app: 'brainrot',
    width: W,
    height: H,
    draw: (ctx) => {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#241703');
      bg.addColorStop(0.5, '#1a0f24');
      bg.addColorStop(1, '#0d0716');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W / 2, 300, 30, W / 2, 300, 700);
      glow.addColorStop(0, 'rgba(255,197,66,.22)');
      glow.addColorStop(1, 'rgba(255,197,66,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      setFont(ctx, 21, 800);
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.fillText('M Y   B R A I N   M A P', W / 2, 58);

      setFont(ctx, 54, 900);
      ctx.fillStyle = '#fff7e6';
      ctx.fillText(`${m.name || '나'}의 뇌구조`, W / 2, 130);

      setFont(ctx, 24, 600);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText(`요즘 머릿속은 “${m.keyword}”`, W / 2, 190);

      const S = 0.9;
      const ox = (W - 1000 * S) / 2;
      const oy = 200;

      // 연결선
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,.09)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 10]);
      m.bubbles.forEach((b) => {
        ctx.beginPath();
        ctx.moveTo(ox + m.center.x * S, oy + m.center.y * S);
        ctx.lineTo(ox + b.x * S, oy + b.y * S);
        ctx.stroke();
      });
      ctx.restore();

      const drawBubble = (b, fill, edge, fs, lines, weight) => {
        const cx = ox + b.x * S;
        const cy = oy + b.y * S;
        const r = b.r * S;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = weight;
        ctx.strokeStyle = edge;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx - r * 0.28, cy - r * 0.36, r * 0.22, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,.2)';
        ctx.fill();

        setFont(ctx, fs * S, 900);
        ctx.fillStyle = '#241704';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lh = fs * S * 1.16;
        lines.forEach((line, i) => {
          ctx.fillText(line, cx, cy - ((lines.length - 1) * lh) / 2 + i * lh);
        });
        ctx.textBaseline = 'top';
      };

      m.bubbles.forEach((b) => drawBubble(b, b.tone.fill, b.tone.edge, b.fs, b.lines, 4));
      drawBubble(m.center, '#FFD98E', '#FFB300', m.center.fs, m.center.lines, 7);

      // 팩트
      const facts = [
        { k: '전생 직업', v: m.life, color: '#c8b8ff' },
        { k: '오늘의 운명 한 줄', v: m.fate, color: '#ffc542' },
        { k: '행운템', v: m.item, color: '#6ef3b6' },
      ];
      let y = 978;
      facts.forEach((f) => {
        ctx.textAlign = 'left';
        setFont(ctx, 20, 800);
        ctx.fillStyle = f.color;
        ctx.fillText(f.k, 96, y);
        setFont(ctx, 28, 700);
        ctx.fillStyle = '#f6f1ff';
        const lines = wrapLines(ctx, f.v, W - 210).slice(0, 2);
        lines.forEach((line, i) => ctx.fillText(line, 96, y + 36 + i * 35));
        y += 36 + lines.length * 35 + 22;
      });

      setFont(ctx, 19, 600);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.fillText('바이럴 놀이터 · 뇌구조 밈 생성기', W / 2, H - 46);
    },
  });
}

/* ---------------------------------------------------------------
   이벤트
   --------------------------------------------------------------- */
const KEYWORDS = Object.keys(PRESETS);
$('#presetChips').innerHTML = KEYWORDS.map((k) => `<button class="chip" type="button" data-kw="${k}">${k}</button>`).join('');
$$('#presetChips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    $('#brKeyword').value = chip.dataset.kw;
    $$('#presetChips .chip').forEach((c) => c.classList.toggle('is-on', c === chip));
    renderPreview();
  });
});

let previewTimer = null;
$('#brKeyword').addEventListener('input', () => {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 120);
  $$('#presetChips .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.kw === $('#brKeyword').value));
});
$('#brName').addEventListener('input', () => {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(renderPreview, 120);
});

$('#randomKeyword').addEventListener('click', () => {
  const kw = KEYWORDS[Math.floor(Math.random() * KEYWORDS.length)];
  $('#brKeyword').value = kw;
  $$('#presetChips .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.kw === kw));
  renderPreview();
  toast(`“${kw}”(으)로 채웠어요`);
});

$('#makeBtn').addEventListener('click', () => {
  model = {
    name: ($('#brName').value || '').trim().slice(0, 10),
    keyword: ($('#brKeyword').value || '').trim().slice(0, 14) || '아무 생각',
    seed: 0,
    o: {},
  };
  editOpen = false;
  $('#editPanel').classList.add('hidden');
  $('#editToggle').textContent = '✏️ 고치기';
  show('resultView');
  renderResult();
});

$('#rerollBtn').addEventListener('click', () => {
  model.seed += 1;
  model.o = {};
  renderResult();
  toast('뇌를 새로고침했습니다 🧠');
});

$('#editToggle').addEventListener('click', () => {
  editOpen = !editOpen;
  $('#editPanel').classList.toggle('hidden', !editOpen);
  $('#editToggle').textContent = editOpen ? '✅ 다 고쳤어요' : '✏️ 고치기';
  if (editOpen) {
    $('#editPanel').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl && built) await renderCard(built);
    downloadCard(`뇌구조-${built.name || '나'}-${built.keyword}.png`);
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyLink() {
  const url = $('#shareUrl').value || window.__lastShareUrl;
  const ok = await copyText(url);
  toast(ok ? '링크를 복사했어요. 친구 뇌도 궁금해지게!' : '복사가 막혔어요. 주소창 링크를 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyLink').addEventListener('click', copyLink);
$('#copyLink2').addEventListener('click', copyLink);

$('#againBtn').addEventListener('click', () => {
  history.replaceState(null, '', '/brainrot/');
  show('formView');
  renderPreview();
});

/* ---------------------------------------------------------------
   부팅
   --------------------------------------------------------------- */
function boot() {
  window.__stage = 'form';
  const params = new URLSearchParams(location.search);
  const raw = params.get('m');
  if (raw) {
    try {
      const parsed = b64d(raw);
      if (parsed && (parsed.k !== undefined || parsed.n !== undefined)) {
        model = {
          name: String(parsed.n || '').slice(0, 10),
          keyword: String(parsed.k || '').slice(0, 14) || '아무 생각',
          seed: Number(parsed.s) || 0,
          o: parsed.o && typeof parsed.o === 'object' ? parsed.o : {},
        };
        $('#brName').value = model.name;
        $('#brKeyword').value = model.keyword === '아무 생각' ? '' : model.keyword;
        show('resultView');
        renderResult({ shared: true });
        return;
      }
    } catch (err) {
      console.warn('공유 링크 해석 실패', err);
      toast('링크를 읽지 못했어요. 새로 만들어 볼까요?', 'warn');
    }
  }
  renderPreview();
  window.__brainrotReady = true;
}

boot();
