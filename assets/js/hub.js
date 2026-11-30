import {
  APPS, APP_ORDER, CATEGORIES, $, $$, getRecent, clearRecent, toast, boot,
  getAllBests,
} from './core.js';

boot('hub');

const FILTERS = ['all', 'record', 'social', 'test'];
const REC_KEY = 'vp:best:v1';

/* 트로피 기준 */
const TROPHIES = [
  { key: 'reaction', emoji: '⚡', name: '번개손', need: '평균 220ms 이하', test: (b) => b.score <= 220 },
  { key: 'color', emoji: '🎨', name: '매의 눈', need: '25단계 이상', test: (b) => b.score >= 25 },
  { key: 'stopwatch', emoji: '⏱️', name: '0.10초 감각', need: '오차 100ms 이하', test: (b) => b.score <= 100 },
  { key: 'memory', emoji: '🧠', name: '기억 박사', need: '10자리 이상', test: (b) => b.score >= 10 },
  { key: 'luck', emoji: '🍀', name: '5연승', need: '5연승 이상', test: (b) => b.score >= 5 },
  { key: 'quiz', emoji: '💯', name: '찐친 인증', need: '88점 이상', test: (b) => b.score >= 88 },
  { key: 'balance', emoji: '🫶', name: '80% 케미', need: '일치율 80% 이상', test: (b) => b.score >= 80 },
];

let filter = 'all';

function readHash() {
  const h = (location.hash || '').replace('#', '');
  return FILTERS.includes(h) ? h : 'all';
}

function badgeOf(app) {
  if (app.badge === 'HOT') return '<span class="badge badge--hot">🔥 HOT</span>';
  if (app.badge === 'NEW') return '<span class="badge badge--new">✨ NEW</span>';
  return '';
}

function renderGrid() {
  const keys = APP_ORDER.filter((k) => filter === 'all' || APPS[k].category === filter);
  const grid = $('#grid');
  grid.innerHTML = keys
    .map((key) => {
      const app = APPS[key];
      const cat = CATEGORIES[app.category];
      return `
      <a class="game-card" href="${app.path}" data-app="${key}" data-category="${app.category}"
         style="--card-accent:${app.accent};--card-tint:${app.tint}">
        <div class="game-card__top">
          <span class="game-card__emoji" aria-hidden="true">${app.emoji}</span>
          <span class="game-card__badges">${badgeOf(app)}</span>
        </div>
        <h3>${app.title}</h3>
        <p>${app.desc}</p>
        <div class="game-card__tags">
          <span class="tag">${cat.emoji} ${cat.label}</span>
          ${app.tags.slice(0, 2).map((t) => `<span class="tag">${t}</span>`).join('')}
        </div>
        <div class="game-card__cta"><span>${app.cta}</span><span class="arrow">→</span></div>
      </a>`;
    })
    .join('');
  $('#gridEmpty').classList.toggle('hidden', keys.length > 0);
  $('#filterHint').textContent = `${keys.length}개 콘텐츠`;
  window.__hub = { ...(window.__hub || {}), filter, shown: keys.length };
}

function setFilter(next, scroll = false) {
  filter = FILTERS.includes(next) ? next : 'all';
  $$('#filterChips .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.filter === filter));
  $$('.topnav a[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === filter));
  renderGrid();
  if (scroll) {
    const el = document.getElementById('pickTitle');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function fmtDate(ts) {
  const d = new Date(ts);
  const diff = Date.now() - ts;
  if (diff < 60 * 1000) return '방금';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}시간 전`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function renderDashboard() {
  const bests = getAllBests();
  const list = $('#dashList');
  const rows = ['reaction', 'color', 'stopwatch', 'memory', 'luck', 'quiz', 'balance'].filter((k) => bests[k]);
  if (!rows.length) {
    list.innerHTML = `<div class="empty">아직 기록이 없어요. 위에서 하나 골라 한 판 하면 여기에 내 최고 기록과 트로피가 쌓입니다.</div>`;
  } else {
    list.innerHTML = rows
      .map((key) => {
        const app = APPS[key];
        const b = bests[key];
        return `<a class="recent__item" href="${app.path}">
          <span class="recent__emoji" aria-hidden="true">${app.emoji}</span>
          <span class="recent__body">
            <span class="recent__title">${app.short} · <b style="color:${app.accent}">${b.label}</b></span>
            <span class="recent__sub">${b.sub || app.metricLabel || ''}</span>
          </span>
          <span class="recent__date">${fmtDate(b.at)}</span>
        </a>`;
      })
      .join('');
  }

  const opened = TROPHIES.filter((t) => bests[t.key] && t.test(bests[t.key]));
  $('#trophyChips').innerHTML = TROPHIES.map((t) => {
    const on = bests[t.key] && t.test(bests[t.key]);
    return `<span class="chip ${on ? 'is-on' : ''}" title="${t.need}" style="${on ? '' : 'opacity:.5'}">${on ? t.emoji : '🔒'} ${t.name}</span>`;
  }).join('');
  $('#trophyCount').textContent = `${opened.length} / ${TROPHIES.length}`;
  $('#clearRecords').classList.toggle('hidden', Object.keys(bests).length === 0);
  window.__hub = { ...(window.__hub || {}), trophies: opened.length, bests: Object.keys(bests).length };
}

function renderRecent() {
  const list = getRecent();
  const box = $('#recentList');
  const count = $('#recentCount');
  const clearBtn = $('#clearRecent');
  count.textContent = list.length ? `${list.length}개` : '아직 없음';
  clearBtn.classList.toggle('hidden', list.length === 0);
  if (!list.length) {
    box.innerHTML = `<div class="empty">아직 저장된 결과가 없어요. 위에서 하나 골라 30초만 써 보세요 — 결과는 이 기기에만 남습니다.</div>`;
    return;
  }
  box.innerHTML = list
    .map((it) => {
      const app = APPS[it.app] || APPS.receipt;
      return `
        <a class="recent__item" href="${it.url}" data-recent="${it.app}">
          <span class="recent__emoji" aria-hidden="true">${app.emoji}</span>
          <span class="recent__body">
            <span class="recent__title">${it.title}</span>
            <span class="recent__sub">${it.sub || app.short}</span>
          </span>
          <span class="recent__date">${fmtDate(it.at)}</span>
        </a>`;
    })
    .join('');
}

function counts() {
  const n = { all: APP_ORDER.length, record: 0, social: 0, test: 0 };
  APP_ORDER.forEach((k) => { n[APPS[k].category] += 1; });
  $('#countAll').textContent = n.all;
  $('#countRecord').textContent = n.record;
  $('#countSocial').textContent = n.social;
  $('#countTest').textContent = n.test;
  $('#statApps').textContent = n.all;
}

/* ---------------- 이벤트 ---------------- */
$$('#filterChips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    setFilter(chip.dataset.filter);
    history.replaceState(null, '', chip.dataset.filter === 'all' ? '/' : `#${chip.dataset.filter}`);
  });
});

$$('.topnav a[data-nav]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    setFilter(a.dataset.nav, true);
    history.replaceState(null, '', a.dataset.nav === 'all' ? '/' : `#${a.dataset.nav}`);
  });
});

$('#randomBtn').addEventListener('click', () => {
  const keys = APP_ORDER.filter((k) => filter === 'all' || APPS[k].category === filter);
  const key = keys[Math.floor(Math.random() * keys.length)];
  location.href = APPS[key].path;
});

$('#clearRecent').addEventListener('click', () => {
  clearRecent();
  renderRecent();
  toast('최근 결과를 지웠어요');
});

$('#clearRecords').addEventListener('click', () => {
  try {
    localStorage.removeItem(REC_KEY);
  } catch (e) { /* noop */ }
  renderDashboard();
  toast('최고 기록과 트로피를 지웠어요');
});

window.addEventListener('hashchange', () => setFilter(readHash()));

/* ---------------- 부팅 ---------------- */
counts();
filter = readHash();
setFilter(filter);
renderDashboard();
renderRecent();

window.__hub = { apps: APP_ORDER.length, recent: getRecent().length, filter, trophies: window.__hub.trophies || 0 };
window.__vpReady = true;
