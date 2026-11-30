/* 바이럴 놀이터 — 공통 유틸 (외부 의존성 0) */

export const CATEGORIES = {
  game: { key: 'game', label: '경쟁·도전 게임', emoji: '🎮' },
  test: { key: 'test', label: '심리테스트 & 밈', emoji: '🔮' },
};

export const APPS = {
  receipt: {
    key: 'receipt',
    emoji: '🧾',
    title: '2026 연말 결산 영수증',
    short: '올해의 내 영수증',
    desc: '올해 쓴 돈·야근·카페인을 감열지 영수증으로 발행. 팩폭 총평까지.',
    path: '/receipt/',
    badge: 'HOT',
    accent: '#6EF3B6',
    tint: 'rgba(110,243,182,.14)',
    category: 'test',
    section: 'test',
    group: 'sense',
    tags: ['#연말정산', '#팩폭', '#감열지'],
    cta: '영수증 뽑기',
  },
  couple: {
    key: 'couple',
    emoji: '💘',
    title: '우리 둘 찐궁합·썸온도',
    short: '찐궁합 썸온도',
    desc: '초대 링크로 둘이 각자 답하면 진짜 답변을 1:1 비교해 궁합 산출.',
    path: '/couple/',
    badge: 'HOT',
    accent: '#FF7BA9',
    tint: 'rgba(255,123,169,.14)',
    category: 'test',
    section: 'test',
    group: 'love',
    tags: ['#2인참여', '#초대링크', '#썸'],
    cta: '궁합 보기',
  },
  personality: {
    key: 'personality',
    emoji: '🎭',
    title: '팩폭 성격·유형 테스트',
    short: '팩폭 성격 테스트',
    desc: '12문항으로 8가지 캐릭터 유형 진단. 찰떡 궁합·상극까지.',
    path: '/personality/',
    badge: 'HOT',
    accent: '#B49CFF',
    tint: 'rgba(180,156,255,.16)',
    category: 'test',
    section: 'test',
    group: 'self',
    tags: ['#12문항', '#8유형', '#찰떡궁합'],
    cta: '테스트 시작',
  },
  brainrot: {
    key: 'brainrot',
    emoji: '🧠',
    title: '뇌구조·전생·운명짤',
    short: '뇌구조 밈 생성기',
    desc: '이름과 키워드만 넣으면 실시간 뇌구조 버블 + 전생 직업 + 행운템.',
    path: '/brainrot/',
    badge: 'NEW',
    accent: '#FFC542',
    tint: 'rgba(255,197,66,.16)',
    category: 'test',
    section: 'test',
    group: 'sense',
    tags: ['#뇌구조', '#전생직업', '#행운템'],
    cta: '밈 만들기',
  },
  reaction: {
    key: 'reaction',
    emoji: '⚡',
    title: '반응속도 챌린지',
    short: '5라운드 반응속도',
    desc: '5라운드 평균 ms로 내 반응속도 등급 확인. 부정출발 감지, 상위 %까지.',
    path: '/reaction/',
    badge: 'NEW',
    accent: '#6CC8FF',
    tint: 'rgba(108,200,255,.16)',
    category: 'record',
    section: 'game',
    group: 'record',
    tags: ['#5라운드', '#ms', '#상위%'],
    cta: '측정하기',
    unit: 'ms',
    metric: 'lower',
    metricLabel: '평균 반응속도',
  },
  color: {
    key: 'color',
    emoji: '🎨',
    title: '절대 색감 테스트',
    short: '60초 색감 테스트',
    desc: '쿠쿠쿠베 방식 60초 타임어택. 판이 커지고 색 차이는 줄어듭니다.',
    path: '/color/',
    badge: 'NEW',
    accent: '#FF6BD6',
    tint: 'rgba(255,107,214,.16)',
    category: 'record',
    section: 'game',
    group: 'record',
    tags: ['#60초', '#타임어택', '#눈나이'],
    cta: '색감 측정',
    unit: '단계',
    metric: 'higher',
    metricLabel: '클리어 단계',
  },
  stopwatch: {
    key: 'stopwatch',
    emoji: '⏱️',
    title: '눈 감고 10.00초',
    short: '10초 감각 챌린지',
    desc: '3초 뒤 타이머가 사라집니다. 감으로 5.00초·10.00초를 맞춰 보세요.',
    path: '/stopwatch/',
    badge: 'NEW',
    accent: '#6EF3B6',
    tint: 'rgba(110,243,182,.16)',
    category: 'record',
    section: 'game',
    group: 'record',
    tags: ['#0.01초', '#블라인드', '#3회'],
    cta: '10초 맞추기',
    unit: 'ms',
    metric: 'lower',
    metricLabel: '오차',
  },
  memory: {
    key: 'memory',
    emoji: '🧠',
    title: '순간 기억력 넘버',
    short: '숫자 기억력 챌린지',
    desc: '자릿수가 늘어나는 숫자를 외워 입력. 두뇌 나이와 상위 %까지.',
    path: '/memory/',
    badge: 'NEW',
    accent: '#B49CFF',
    tint: 'rgba(180,156,255,.16)',
    category: 'record',
    section: 'game',
    group: 'record',
    tags: ['#자릿수', '#두뇌나이', '#상위%'],
    cta: '기억력 측정',
    unit: '자리',
    metric: 'higher',
    metricLabel: '기억한 자릿수',
  },
  luck: {
    key: 'luck',
    emoji: '🍀',
    title: '광기 운빨 연승전',
    short: '운빨 연승 도전',
    desc: '가위바위보 연승에 도전. 3연승은 상위 12%, 10연승은 0.1%의 세계.',
    path: '/luck/',
    badge: 'NEW',
    accent: '#FFC542',
    tint: 'rgba(255,197,66,.16)',
    category: 'record',
    section: 'game',
    group: 'record',
    tags: ['#연승', '#1/2^N', '#명예의전당'],
    cta: '연승 도전',
    unit: '연승',
    metric: 'higher',
    metricLabel: '최고 연승',
  },
  quiz: {
    key: 'quiz',
    emoji: '📝',
    title: '나를 맞춰봐! 찐친 모의고사',
    short: '찐친 모의고사',
    desc: '내가 8문제 정답을 만들면 친구가 풀고 채점. 오답 팩폭 리포트까지.',
    path: '/quiz/',
    badge: 'NEW',
    accent: '#FF9F45',
    tint: 'rgba(255,159,69,.16)',
    category: 'social',
    section: 'game',
    group: 'battle',
    tags: ['#출제', '#채점', '#성적표'],
    cta: '모의고사 만들기',
    unit: '점',
    metric: 'higher',
    metricLabel: '찐친 점수',
  },
  balance: {
    key: 'balance',
    emoji: '⚖️',
    title: '극한 밸런스 게임',
    short: '극한 밸런스',
    desc: '매콤한 10문항으로 성향 분석. 친구와 일치율 배틀까지.',
    path: '/balance/',
    badge: 'NEW',
    accent: '#C0F06B',
    tint: 'rgba(192,240,107,.16)',
    category: 'social',
    section: 'game',
    group: 'battle',
    tags: ['#10문항', '#성향분석', '#일치율'],
    cta: '밸런스 시작',
    unit: '%',
    metric: 'higher',
    metricLabel: '친구 일치율',
  },
};

export const APP_ORDER = [
  'reaction', 'color', 'stopwatch', 'memory', 'luck',
  'quiz', 'balance',
  'couple', 'personality', 'receipt', 'brainrot',
];

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* ---------- 인코딩 ---------- */
export function b64e(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function b64d(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s.padEnd(Math.ceil(s.length / 4) * 4, '='));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* ---------- 결정적 난수 ---------- */
export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pick(arr, rand) {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

/* ---------- 내 최고 기록 (localStorage) ---------- */
const BEST_KEY = 'vp:best:v1';
export function getAllBests() {
  try {
    const o = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch (e) {
    return {};
  }
}
export function getBest(key) {
  return getAllBests()[key] || null;
}
/** 기존 최고 기록보다 좋을 때만 저장. 항상 최신 best를 돌려준다. */
export function saveBest(key, data) {
  const map = getAllBests();
  const prev = map[key];
  const lowerBetter = APPS[key] && APPS[key].metric === 'lower';
  const better =
    !prev ||
    typeof prev.score !== 'number' ||
    (lowerBetter ? data.score < prev.score : data.score > prev.score);
  if (better) {
    map[key] = { score: data.score, label: data.label, sub: data.sub || '', at: Date.now() };
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify(map));
    } catch (e) {
      /* 저장 실패해도 앱은 계속 */
    }
    return { ...map[key], isNew: true };
  }
  return { ...prev, isNew: false };
}

/* ---------- 최근 결과 보관함 ---------- */
const RECENT_KEY = 'vp:recent:v1';
export function getRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}
export function saveRecent(entry) {
  try {
    const list = getRecent().filter((it) => it.url !== entry.url);
    list.unshift({ ...entry, at: Date.now() });
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 12)));
  } catch (e) {
    /* 저장 실패해도 앱은 계속 */
  }
}
export function clearRecent() {
  try {
    localStorage.removeItem(RECENT_KEY);
  } catch (e) {
    /* noop */
  }
}

/* ---------- 심리테스트 결과 보관함 ---------- */
const PSYCHE_KEY = 'vp:psyche:v1';
export function getPsyche() {
  try {
    const list = JSON.parse(localStorage.getItem(PSYCHE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((it) => it && it.slug) : [];
  } catch (e) {
    return [];
  }
}
/** 같은 테스트는 마지막 결과로 갱신하고, 최대 12종을 보관한다. */
export function savePsyche(entry) {
  try {
    const list = getPsyche().filter((it) => it.slug !== entry.slug);
    list.unshift({ ...entry, at: Date.now() });
    localStorage.setItem(PSYCHE_KEY, JSON.stringify(list.slice(0, 12)));
  } catch (e) {
    /* 저장 실패해도 앱은 계속 */
  }
}
export function clearPsyche() {
  try {
    localStorage.removeItem(PSYCHE_KEY);
  } catch (e) {
    /* noop */
  }
}

/* ---------- 공유 / 복사 ---------- */
export function absoluteUrl(path, params = {}) {
  const url = new URL(path, location.origin);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  return url.toString();
}

export async function copyText(text) {
  window.__lastShareUrl = text;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

let toastTimer = null;
export function toast(message, kind = 'ok') {
  let el = document.getElementById('vp-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'vp-toast';
    el.className = 'vp-toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.dataset.kind = kind;
  el.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-on'), 2300);
}

export function setBusy(btn, busy) {
  if (!btn) return;
  btn.classList.toggle('is-busy', !!busy);
  if (busy) btn.setAttribute('disabled', 'disabled');
  else btn.removeAttribute('disabled');
}

/* ---------- 캔버스 PNG 카드 ---------- */
export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export const CARD_FONT = '"Noto Sans CJK KR", "Noto Sans KR", "Malgun Gothic", sans-serif';
export const MONO_FONT = '"Noto Sans Mono CJK KR", "Noto Sans CJK KR", monospace';

export function setFont(ctx, size, weight = 700, family = CARD_FONT) {
  ctx.font = `${weight} ${size}px ${family}`;
}

export function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  const paragraphs = String(text).split('\n');
  for (const para of paragraphs) {
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    lines.push(line);
  }
  return lines;
}

export function drawText(ctx, text, x, y, opts = {}) {
  const {
    size = 32,
    weight = 700,
    color = '#111',
    align = 'left',
    maxWidth = 900,
    lineHeight = Math.round(size * 1.35),
    family = CARD_FONT,
    maxLines = 10,
  } = opts;
  setFont(ctx, size, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const lines = wrapLines(ctx, text, maxWidth).slice(0, maxLines);
  lines.forEach((line, i) => {
    const lx = align === 'center' ? x : align === 'right' ? x : x;
    ctx.fillText(line, lx, y + i * lineHeight);
  });
  return y + lines.length * lineHeight;
}

export async function makeCard({ app, width = 1080, height = 1350, draw }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  try {
    await draw(ctx, width, height);
    const dataUrl = canvas.toDataURL('image/png');
    const ok = dataUrl.startsWith('data:image/png;base64,') && dataUrl.length > 5000;
    window.__card = {
      app,
      width,
      height,
      dataUrlLength: dataUrl.length,
      bytes: Math.round((dataUrl.length * 3) / 4),
      ok,
      errors: window.__cardErrors || 0,
      at: Date.now(),
    };
    window.__cardUrl = dataUrl;
    if (!ok) throw new Error('PNG dataURL이 비어 있습니다');
    return dataUrl;
  } catch (err) {
    window.__cardErrors = (window.__cardErrors || 0) + 1;
    window.__card = { app, ok: false, error: String((err && err.message) || err) };
    throw err;
  }
}

export function downloadCard(filename) {
  if (!window.__cardUrl) {
    toast('아직 결과 카드가 없어요', 'warn');
    return false;
  }
  const a = document.createElement('a');
  a.href = window.__cardUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.__lastDownload = { filename, length: window.__cardUrl.length, at: Date.now() };
  toast('PNG 카드 저장을 시작했어요');
  return true;
}

export function svgToImage(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG 이미지 변환 실패'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export function loadApp(key) {
  const app = APPS[key];
  document.documentElement.style.setProperty('--accent', app.accent);
  document.documentElement.style.setProperty('--tint', app.tint);
  const back = document.getElementById('vp-back');
  if (back) back.setAttribute('href', '/');
  return app;
}

export function fmtNum(n) {
  return Math.round(n).toLocaleString('ko-KR');
}

/* 페이지 공통 부트 신호 */
export function boot(name) {
  document.body.dataset.app = name;
  window.__app = name;
}
