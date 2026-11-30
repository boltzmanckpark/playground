/* 바이럴 놀이터 — 공통 유틸 (외부 의존성 0) */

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
  },
  couple: {
    key: 'couple',
    emoji: '💘',
    title: '우리 둘 찐궁합·썸온도',
    short: '찐궁합 썸온도',
    desc: '초대 링크로 둘이 각자 답하면 진짜 답변을 1:1 비교해 궁합 산출.',
    path: '/couple/',
    badge: 'NEW',
    accent: '#FF7BA9',
    tint: 'rgba(255,123,169,.14)',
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
  },
};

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
