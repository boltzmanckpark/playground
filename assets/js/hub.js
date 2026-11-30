import {
  APPS, $, $$, getRecent, clearRecent, toast, boot, getAllBests, getPsyche, clearPsyche,
} from './core.js';
import { PSYCHO_CARDS, TESTS } from './psycho-data.js';
import { emblemFor } from './psycho-art.js';

boot('hub');

const GAME_ORDER = ['reaction', 'color', 'stopwatch', 'memory', 'luck', 'quiz', 'balance'];
const LEGACY_TEST_ORDER = ['couple', 'personality', 'receipt', 'brainrot'];
const REC_KEY = 'vp:best:v1';
const NAVS = ['all', 'game', 'test', 'dash'];

/* ---------- 트로피 (게임 7 + 심리테스트 2) ---------- */
const TROPHIES = [
  { key: 'reaction', emoji: '⚡', name: '번개손', need: '평균 220ms 이하', test: (b) => b.score <= 220 },
  { key: 'color', emoji: '🎨', name: '매의 눈', need: '25단계 이상', test: (b) => b.score >= 25 },
  { key: 'stopwatch', emoji: '⏱️', name: '0.10초 감각', need: '오차 100ms 이하', test: (b) => b.score <= 100 },
  { key: 'memory', emoji: '🧠', name: '기억 박사', need: '10자리 이상', test: (b) => b.score >= 10 },
  { key: 'luck', emoji: '🍀', name: '5연승', need: '5연승 이상', test: (b) => b.score >= 5 },
  { key: 'quiz', emoji: '💯', name: '찐친 인증', need: '88점 이상', test: (b) => b.score >= 88 },
  { key: 'balance', emoji: '🫶', name: '80% 케미', need: '일치율 80% 이상', test: (b) => b.score >= 80 },
  { key: 'psy3', emoji: '🧭', name: '심리 탐험가', need: '심리테스트 3종', kind: 'psy', test: (n) => n >= 3 },
  { key: 'psy6', emoji: '🧿', name: '유형 수집가', need: '심리테스트 6종', kind: 'psy', test: (n) => n >= 6 },
];

let gameFilter = 'all';
let testFilter = 'all';
let view = 'all';

/* ---------- 카드 데이터 ---------- */
const psyBySlug = {};
PSYCHO_CARDS.forEach((c) => {
  psyBySlug[c.slug] = c;
});

const TEST_CARDS = [
  ...PSYCHO_CARDS.map((c) => ({ ...c, legacy: false, psy: true })),
  ...LEGACY_TEST_ORDER.map((key) => {
    const app = APPS[key];
    const labels = {
      couple: { emoji: '💘', label: '연애' },
      personality: { emoji: '🎭', label: '성격·심리' },
      receipt: { emoji: '🎨', label: '감성·밈' },
      brainrot: { emoji: '🎨', label: '감성·밈' },
    }[key];
    return {
      key,
      slug: key,
      emoji: app.emoji,
      title: app.title,
      short: app.short,
      desc: app.desc,
      path: app.path,
      cta: app.cta,
      badge: app.badge,
      accent: app.accent,
      tint: app.tint,
      group: app.group,
      groupLabel: labels.label,
      groupEmoji: labels.emoji,
      tags: app.tags,
      legacy: true,
    };
  }),
];

const GAME_LABELS = {
  record: { emoji: '🔥', label: '기록·경쟁' },
  battle: { emoji: '⚔️', label: '2인 배틀' },
};

const ALL_CARDS = {};
[...GAME_ORDER.map((k) => ({ ...APPS[k], legacy: false, game: true })), ...TEST_CARDS].forEach((c) => {
  ALL_CARDS[c.key] = c;
});

const TEST_FILTERS = ['all', 'self', 'love', 'daily', 'sense', 'relation'];
const GAME_FILTERS = ['all', 'record', 'battle'];

/* ---------- 렌더 ---------- */
function badgeOf(app) {
  if (app.badge === 'HOT') return '<span class="badge badge--hot">🔥 HOT</span>';
  if (app.badge === 'NEW') return '<span class="badge badge--new">✨ NEW</span>';
  return '';
}

function emojiBox(card) {
  if (!card.legacy && TESTS[card.slug]) {
    const first = Object.keys(TESTS[card.slug].types)[0];
    return `<span class="game-card__emoji game-card__emoji--art">${emblemFor(TESTS[card.slug], first, 54)}</span>`;
  }
  return `<span class="game-card__emoji" aria-hidden="true">${card.emoji}</span>`;
}

function cardHtml(card) {
  const meta = card.psy
    ? `<span class="tag">${card.questions}문항 · ${card.types}유형</span><span class="tag">${card.groupEmoji} ${card.groupLabel}</span>`
    : `<span class="tag">${card.groupEmoji} ${card.groupLabel}</span>${(card.tags || []).slice(0, 1).map((t) => `<span class="tag">${t}</span>`).join('')}`;
  return `
  <a class="game-card" href="${card.path}" data-app="${card.key}"
     style="--card-accent:${card.accent};--card-tint:${card.tint}">
    <div class="game-card__top">
      ${emojiBox(card)}
      <span class="game-card__badges">${badgeOf(card)}</span>
    </div>
    <h3>${card.title}</h3>
    <p>${card.desc}</p>
    <div class="game-card__tags">${meta}</div>
    <div class="game-card__cta"><span>${card.cta}</span><span class="arrow">→</span></div>
  </a>`;
}

function renderGames() {
  const keys = GAME_ORDER.filter((k) => gameFilter === 'all' || APPS[k].group === gameFilter);
  $('#gameGrid').innerHTML = keys
    .map((k) => {
      const app = APPS[k];
      const lab = GAME_LABELS[app.group] || { emoji: '🎮', label: '게임' };
      return cardHtml({ ...app, legacy: false, groupLabel: lab.label, groupEmoji: lab.emoji });
    })
    .join('');
  $$('#gameChips .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.gfilter === gameFilter));
  window.__hub = { ...(window.__hub || {}), games: keys.length, gameFilter };
}

function renderTests() {
  const cards = TEST_CARDS.filter((c) => testFilter === 'all' || c.group === testFilter);
  $('#testGrid').innerHTML = cards.map((c) => cardHtml(c)).join('');
  $$('#testChips .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.tfilter === testFilter));
  window.__hub = { ...(window.__hub || {}), tests: cards.length, testFilter };
}

function counts() {
  const g = { all: GAME_ORDER.length, record: 0, battle: 0 };
  GAME_ORDER.forEach((k) => { g[APPS[k].group] += 1; });
  $('#countGameAll').textContent = g.all;
  $('#countRecord').textContent = g.record;
  $('#countBattle').textContent = g.battle;

  const t = { all: TEST_CARDS.length, self: 0, love: 0, daily: 0, sense: 0, relation: 0 };
  TEST_CARDS.forEach((c) => { t[c.group] = (t[c.group] || 0) + 1; });
  $('#countTestAll').textContent = t.all;
  $('#countSelf').textContent = t.self;
  $('#countLove').textContent = t.love;
  $('#countDaily').textContent = t.daily;
  $('#countSense').textContent = t.sense;
  $('#countRelation').textContent = t.relation;

  $('#statApps').textContent = GAME_ORDER.length + TEST_CARDS.length;
  $('#statGames').textContent = GAME_ORDER.length;
  $('#statTests').textContent = TEST_CARDS.length;
}

function setView(next, { scroll = false } = {}) {
  view = NAVS.includes(next) ? next : 'all';
  const showGame = view !== 'test';
  const showTest = view !== 'game';
  const g = document.getElementById('secGame');
  const t = document.getElementById('secTest');
  g.classList.toggle('is-hidden', !showGame);
  t.classList.toggle('is-hidden', !showTest);
  $$('.topnav a[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === view));
  $$('.portal-card').forEach((el) => el.classList.toggle('is-dim', view !== 'all' && el.dataset.portal !== view));
  if (scroll) {
    const target = view === 'game' ? g : view === 'test' ? t : view === 'dash' ? document.getElementById('dash') : null;
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  window.__hub = { ...(window.__hub || {}), view, showGame, showTest };
}

function readHash() {
  const h = (location.hash || '').replace('#', '');
  return NAVS.includes(h) ? h : 'all';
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
  const psyche = getPsyche();
  const list = $('#dashList');
  const rows = GAME_ORDER.filter((k) => bests[k]);
  if (!rows.length) {
    list.innerHTML = `<div class="empty">아직 게임 기록이 없어요. 🎮 게임 하나 골라 한 판 하면 여기에 최고 기록과 트로피가 쌓입니다.</div>`;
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

  const opened = TROPHIES.filter((t) => (t.kind === 'psy' ? t.test(psyche.length) : bests[t.key] && t.test(bests[t.key])));
  $('#trophyChips').innerHTML = TROPHIES.map((t) => {
    const on = t.kind === 'psy' ? t.test(psyche.length) : bests[t.key] && t.test(bests[t.key]);
    return `<span class="chip ${on ? 'is-on' : ''}" title="${t.need}" style="${on ? '' : 'opacity:.5'}">${on ? t.emoji : '🔒'} ${t.name}</span>`;
  }).join('');
  $('#trophyCount').textContent = `${opened.length} / ${TROPHIES.length}`;
  $('#clearRecords').classList.toggle('hidden', Object.keys(bests).length === 0);
  window.__hub = { ...(window.__hub || {}), trophies: opened.length, bests: Object.keys(bests).length };
}

function renderPsyche() {
  const list = getPsyche();
  const box = $('#psyShelf');
  $('#psyCount').textContent = list.length ? `${list.length}종 완료` : '아직 없음';
  $('#clearPsyche').classList.toggle('hidden', list.length === 0);
  if (!list.length) {
    box.innerHTML = `<div class="empty">아직 저장된 심리테스트 결과가 없어요. 🔮 위에서 하나 골라 10문항만 답하면 유형과 궁합이 여기에 남습니다.</div>`;
    return;
  }
  box.innerHTML = list
    .map((it) => {
      const meta = psyBySlug[it.slug];
      const art = TESTS[it.slug] && TESTS[it.slug].types[it.type] ? emblemFor(TESTS[it.slug], it.type, 46) : '';
      return `<a class="psy-shelf__item" href="${it.url || (meta ? meta.path : '/#test')}" data-psy="${it.slug}">
        <span class="psy-shelf__art">${art || (meta ? meta.emoji : '🔮')}</span>
        <span class="psy-shelf__body">
          <span class="psy-shelf__k">${meta ? meta.short : it.slug}${it.name ? ` · ${it.name}` : ''}</span>
          <span class="psy-shelf__v" style="color:${it.accent || 'var(--accent)'}">${it.typeName || ''}</span>
        </span>
        <span class="recent__date">${fmtDate(it.at)}</span>
      </a>`;
    })
    .join('');
}

function renderRecent() {
  const list = getRecent();
  const box = $('#recentList');
  $('#recentCount').textContent = list.length ? `${list.length}개` : '아직 없음';
  $('#clearRecent').classList.toggle('hidden', list.length === 0);
  if (!list.length) {
    box.innerHTML = `<div class="empty">아직 저장된 결과가 없어요. 게임도 심리테스트도 여기에 모입니다.</div>`;
    return;
  }
  box.innerHTML = list
    .map((it) => {
      const app = ALL_CARDS[it.app] || APPS.receipt;
      return `
        <a class="recent__item" href="${it.url}" data-recent="${it.app}">
          <span class="recent__emoji" aria-hidden="true">${app.emoji || '✨'}</span>
          <span class="recent__body">
            <span class="recent__title">${it.title}</span>
            <span class="recent__sub">${it.sub || app.short || ''}</span>
          </span>
          <span class="recent__date">${fmtDate(it.at)}</span>
        </a>`;
    })
    .join('');
}

/* ---------- 이벤트 ---------- */
$$('#gameChips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    gameFilter = GAME_FILTERS.includes(chip.dataset.gfilter) ? chip.dataset.gfilter : 'all';
    renderGames();
  });
});
$$('#testChips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    testFilter = TEST_FILTERS.includes(chip.dataset.tfilter) ? chip.dataset.tfilter : 'all';
    renderTests();
  });
});

$$('.topnav a[data-nav]').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const next = a.dataset.nav;
    history.replaceState(null, '', next === 'all' ? '/' : `#${next}`);
    setView(next, { scroll: true });
  });
});

$$('.portal-card').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const next = a.dataset.portal;
    history.replaceState(null, '', `#${next}`);
    setView(next, { scroll: true });
  });
});

$('#randomGame').addEventListener('click', () => {
  const keys = GAME_ORDER.filter((k) => gameFilter === 'all' || APPS[k].group === gameFilter);
  location.href = APPS[keys[Math.floor(Math.random() * keys.length)]].path;
});
$('#randomTest').addEventListener('click', () => {
  const cards = TEST_CARDS.filter((c) => testFilter === 'all' || c.group === testFilter);
  location.href = cards[Math.floor(Math.random() * cards.length)].path;
});

$('#clearRecent').addEventListener('click', () => {
  clearRecent();
  renderRecent();
  toast('최근 결과를 지웠어요');
});
$('#clearPsyche').addEventListener('click', () => {
  clearPsyche();
  renderPsyche();
  renderDashboard();
  toast('심리테스트 보관함을 지웠어요');
});
$('#clearRecords').addEventListener('click', () => {
  try {
    localStorage.removeItem(REC_KEY);
  } catch (e) { /* noop */ }
  renderDashboard();
  toast('최고 기록과 트로피를 지웠어요');
});

window.addEventListener('hashchange', () => setView(readHash(), { scroll: true }));

/* ---------- 부팅 ---------- */
counts();
renderGames();
renderTests();
renderDashboard();
renderPsyche();
renderRecent();
setView(readHash());

window.__hub = {
  apps: GAME_ORDER.length + TEST_CARDS.length,
  games: GAME_ORDER.length,
  tests: TEST_CARDS.length,
  recent: getRecent().length,
  psyche: getPsyche().length,
  trophies: (window.__hub && window.__hub.trophies) || 0,
  filter: gameFilter,
  testFilter,
  view,
};
window.__vpReady = true;
