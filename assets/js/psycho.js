/* 바이럴 놀이터 — 심리테스트 공통 엔진 (외부 의존성 0)
   · 데이터: /assets/js/tests/*.js → /assets/js/psycho-data.js
   · 4축 게이지 · 8유형 · 찰떡/상극 · 친구 비교 링크 · 1080×1920 PNG 카드
   · 공유 URL: ?r=유형&n=이름 (결과) · ?a=유형&b=유형&an=이름&bn=이름 (비교) */

import {
  $, $$, copyText, toast, savePsyche, saveRecent, absoluteUrl,
  makeCard, downloadCard, roundRect, setFont, wrapLines, svgToImage,
} from './core.js';
import { TESTS, TEST_ORDER } from './psycho-data.js';
import { emblemFor, pageFrameSvg, canvasFrame, typeAccent } from './psycho-art.js';

/* ---------------- 유틸 ---------------- */
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ---------------- 점수 ---------------- */
const AXIS_STATS = new WeakMap();
function axisStats(test) {
  if (AXIS_STATS.has(test)) return AXIS_STATS.get(test);
  const n = test.axes.length;
  const base = new Array(n).fill(0);
  const vars = new Array(n).fill(0);
  test.questions.forEach((q) => {
    for (let i = 0; i < n; i += 1) {
      const vals = q.opts.map((o) => (o.w && o.w[i]) || 0);
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const varr = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      base[i] += mean;
      vars[i] += varr;
    }
  });
  const out = { base, sd: vars.map((v) => Math.sqrt(Math.max(v, 0.3))) };
  AXIS_STATS.set(test, out);
  return out;
}

export function axisScores(test, answers) {
  const n = test.axes.length;
  const sum = new Array(n).fill(0);
  answers.forEach((choice, qi) => {
    const q = test.questions[qi];
    if (!q) return;
    const opt = q.opts[choice] || q.opts[0];
    for (let i = 0; i < n; i += 1) sum[i] += opt.w[i] || 0;
  });
  const { base, sd } = axisStats(test);
  return sum.map((s, i) => {
    const raw = answers.length ? s - (base[i] * answers.length) / test.questions.length : 0;
    const z = raw / (sd[i] * Math.sqrt(Math.max(answers.length, 1) / test.questions.length) * 1.7);
    const pct = clamp(50 + 50 * Math.tanh(z), 5, 95);
    return { raw, pct: Math.round(pct), left: 100 - Math.round(pct) };
  });
}

export function computeType(test, answers) {
  const keys = Object.keys(test.types);
  const axes = axisScores(test, answers);
  const salt = answers.join('') + answers.length;
  // 각 축의 방향(50% 기준)으로 4비트 시그니처를 만들고, 가장 가까운 유형을 고른다.
  // 8유형이 16사분면을 고르게 나누도록 동점은 답변 해시로 결정한다.
  const bits = axes.map((a) => (a.pct >= 50 ? 1 : 0));
  const exact = keys.find((k) => (test.types[k].profile || []).every((v, i) => (v ? 1 : 0) === bits[i]));
  if (exact) return { key: exact, axes, scores: 0 };
  let bestKey = keys[0];
  let bestScore = 99;
  keys.forEach((key) => {
    const p = test.types[key].profile || [0, 0, 0, 0];
    let dist = 0;
    p.forEach((v, i) => {
      if ((v ? 1 : 0) !== bits[i]) dist += 1;
    });
    const tie = (hashStr(key + salt) % 1000) / 100000;
    const score = dist - tie;
    if (score < bestScore) {
      bestScore = score;
      bestKey = key;
    }
  });
  return { key: bestKey, axes, scores: bestScore };
}

export function compatOf(test, a, b) {
  const ta = test.types[a];
  const tb = test.types[b];
  if (!ta || !tb) return { score: 50, label: '알 수 없음', tier: 'mid', same: 0, diff: 4 };
  const pa = ta.profile || [];
  const pb = tb.profile || [];
  let same = 0;
  const diffIdx = [];
  pa.forEach((v, i) => {
    if (v === pb[i]) same += 1;
    else diffIdx.push(i);
  });
  let score = 44 + same * 13;
  if (a === b) score += 3;
  if (ta.best === b || tb.best === a) score = Math.max(score, 89) + 3;
  if (ta.worst === b || tb.worst === a) score = Math.min(score, 37);
  score = clamp(Math.round(score), 18, 99);
  let label = '상극 케미';
  let tier = 'bad';
  if (score >= 90) {
    label = '운명급 찰떡';
    tier = 'best';
  } else if (score >= 79) {
    label = '찰떡 궁합';
    tier = 'best';
  } else if (score >= 66) {
    label = '잘 맞는 편';
    tier = 'good';
  } else if (score >= 52) {
    label = '노력형 궁합';
    tier = 'mid';
  } else if (score >= 40) {
    label = '티격태격';
    tier = 'low';
  }
  return { score, label, tier, same, diff: diffIdx.length, diffIdx };
}

/* ---------------- 테마 ---------------- */
function applyTheme(test) {
  const r = document.documentElement.style;
  r.setProperty('--accent', test.theme.accent);
  r.setProperty('--accent-2', test.theme.accent2);
  r.setProperty('--tint', test.theme.dim);
  r.setProperty('--psy-bg1', test.theme.bg1);
  r.setProperty('--psy-bg2', test.theme.bg2);
  r.setProperty('--psy-bg3', test.theme.bg3 || test.theme.bg2);
}

/* ---------------- 상태 ---------------- */
let test = null;
let state = {
  stage: 'intro',
  answers: [],
  idx: 0,
  name: '',
  typeKey: null,
  axes: null,
  fromType: null,
  fromName: '',
  compare: null,
};

function setStage(stage) {
  state.stage = stage;
  ['intro', 'quiz', 'result', 'shared', 'compare'].forEach((s) => {
    const el = document.getElementById(`psy-${s}`);
    if (el) el.classList.toggle('hidden', s !== stage);
  });
  sync();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function sync() {
  window.__psyche = {
    slug: test.slug,
    stage: state.stage,
    type: state.typeKey,
    typeName: state.typeKey ? test.types[state.typeKey].name : '',
    typeCount: Object.keys(test.types).length,
    answers: state.answers.slice(),
    answered: state.answers.length,
    axes: state.axes ? state.axes.map((a) => a.pct) : [],
    name: state.name,
    fromType: state.fromType,
    compare: state.compare ? { ...state.compare } : null,
    shareUrl: window.__lastShareUrl || '',
    types: Object.keys(test.types),
  };
}

/* ---------------- 마크업 ---------------- */
function typeGridHtml(size = 54) {
  return Object.keys(test.types)
    .map(
      (k) => `<span class="psy-mini" title="${esc(test.types[k].name)}">${emblemFor(test, k, size)}</span>`
    )
    .join('');
}

function renderShell() {
  const root = document.getElementById('psyRoot');
  const t = test;
  root.innerHTML = `
  <header class="apphead psyhead">
    <span class="apphead__eyebrow">${t.no} · ${t.emoji} ${esc(t.kicker)}</span>
    <h1>${esc(t.title)}</h1>
    <p>${esc(t.intro)}</p>
  </header>

  <!-- 시작 -->
  <section id="psy-intro" class="stack">
    <div class="panel psy-intro">
      <div class="psy-intro__art" id="introArt">${typeGridHtml(58)}</div>
      <p class="psy-intro__cap">${Object.keys(t.types).length}가지 유형 · ${t.questions.length}문항 · ${esc(t.minutes)}</p>
      <label class="field" for="psyName">
        <span class="field__label">결과 카드에 넣을 이름 (선택)</span>
        <input id="psyName" class="input" type="text" maxlength="10" placeholder="예: 하늘" />
      </label>
      <button class="btn btn--primary btn--lg btn--block" id="startBtn" type="button">테스트 시작하기 →</button>
      <p class="note" style="margin:10px 0 0">첫 느낌으로 고르면 결과가 더 정확해요. 8유형이 나옵니다.</p>
    </div>
    <div class="panel">
      <h2 class="panel__title">이런 걸 알 수 있어요</h2>
      <ul class="bullets note" id="introBullets">${t.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
    </div>
    <div class="panel psy-howto">
      <h2 class="panel__title">친구와 비교하는 법</h2>
      <p class="note" style="margin:0">결과 화면에서 <b>친구와 비교 링크 복사</b>를 누르면 두 사람의 유형과 궁합이 담긴 주소가 복사됩니다. 친구가 열면 바로 궁합이 보이고, 친구도 테스트하면 서로의 결과가 나란히 붙습니다.</p>
    </div>
  </section>

  <!-- 퀴즈 -->
  <section id="psy-quiz" class="hidden">
    <div class="quiz-top">
      <button class="btn btn--sm btn--ghost" id="quizBack" type="button">← 이전</button>
      <span class="quiz-top__who" id="quizWho">질문</span>
      <span class="quiz-top__count" id="quizCount">1 / ${t.questions.length}</span>
    </div>
    <div class="progress">
      <div class="progress__bar"><div class="progress__fill" id="qFill"></div></div>
      <span class="progress__label" id="qPct">0%</span>
    </div>
    <div class="q-card" id="qCard">
      <span class="q-card__no" id="qNo">Q1</span>
      <h2 id="qText"></h2>
      <div class="q-opts" id="qOpts"></div>
    </div>
    <p class="note center" style="margin-top:12px">너무 고민하지 말고, 첫 느낌으로 골라 주세요.</p>
  </section>

  <!-- 친구가 보낸 결과 -->
  <section id="psy-shared" class="hidden stack">
    <div class="result-banner" id="sharedBanner"></div>
    <div class="type-card" id="sharedCard">
      <div class="type-card__art" id="sharedArt"></div>
      <span class="type-card__kicker">친구의 유형</span>
      <h1 id="sharedName">-</h1>
      <p id="sharedTagline">-</p>
      <div class="type-quote" id="sharedOne"></div>
    </div>
    <div class="panel">
      <h2 class="panel__title">나도 하면 궁합이 나옵니다</h2>
      <p class="note" style="margin:0 0 12px">${t.questions.length}문항, ${esc(t.minutes)}. 같은 테스트로 내 유형을 뽑으면 두 사람의 궁합과 대화 팁까지 보여드려요.</p>
      <label class="field" for="psyName2">
        <span class="field__label">내 이름 (선택)</span>
        <input id="psyName2" class="input" type="text" maxlength="10" placeholder="예: 하늘" />
      </label>
      <button class="btn btn--primary btn--lg btn--block" id="sharedStartBtn" type="button">나도 테스트하고 궁합 보기 →</button>
    </div>
  </section>

  <!-- 결과 -->
  <section id="psy-result" class="hidden">
    <div id="resultBanner" class="result-banner hidden"></div>
    <div class="type-card" id="typeCard">
      <div class="type-card__art" id="typeArt"></div>
      <span class="type-card__kicker">당신의 유형</span>
      <h1 id="typeName">-</h1>
      <p id="typeTagline">-</p>
      <div class="type-quote" id="typeOne"></div>
      <div class="chips psy-chips" id="typeChips"></div>
    </div>

    <div class="panel">
      <h2 class="panel__title">성향 게이지</h2>
      <p class="panel__desc">왼쪽과 오른쪽 중 어디에 더 가까운지 보여드려요.</p>
      <div class="axes" id="axesList"></div>
    </div>

    <div class="panel">
      <h2 class="panel__title">이건 좀 소름 돋는 팩폭</h2>
      <ul class="features" id="features"></ul>
    </div>

    <div class="panel" id="extraPanel">
      <div id="extraBody"></div>
    </div>

    <div class="match-grid">
      <div class="match match--best">
        <span class="match__k">💚 찰떡 궁합</span>
        <div class="match__art" id="bestArt"></div>
        <b id="bestName">-</b>
        <p id="bestDesc"></p>
      </div>
      <div class="match match--worst">
        <span class="match__k">💥 상극</span>
        <div class="match__art" id="worstArt"></div>
        <b id="worstName">-</b>
        <p id="worstDesc"></p>
      </div>
    </div>

    <div class="compare-box hidden" id="compareBox"></div>

    <div class="result-actions">
      <button class="btn btn--primary btn--lg" id="savePng" type="button">🖼 결과 카드 PNG 저장</button>
      <button class="btn btn--lg" id="copyLink" type="button">🔗 내 결과 링크 복사</button>
      <button class="btn btn--lg" id="copyCompare" type="button">💞 친구와 비교 링크 복사</button>
    </div>
    <div class="share-box">
      <input class="input" id="shareUrl" type="text" readonly aria-label="공유 링크" />
      <button class="btn" id="copyLink2" type="button">복사</button>
    </div>
    <div class="btn-row" style="margin-top:12px">
      <button class="btn btn--ghost" id="againBtn" type="button">다시 테스트</button>
      <a class="btn btn--ghost" href="/#test">다른 테스트 보기</a>
    </div>
    <p class="note" style="margin-top:12px">1080×1920 세로 카드로 저장돼요. 인스타 스토리에 딱 맞는 비율입니다.</p>
  </section>

  <!-- 비교 -->
  <section id="psy-compare" class="hidden stack">
    <div class="compare-hero" id="compareHero"></div>
    <div class="duo" id="compareDuo"></div>
    <div class="panel">
      <h2 class="panel__title">이 조합 설명서</h2>
      <ul class="report" id="compareReport"></ul>
    </div>
    <div class="result-actions">
      <button class="btn btn--primary btn--lg" id="savePngCompare" type="button">🖼 궁합 카드 PNG 저장</button>
      <button class="btn btn--lg" id="copyCompare2" type="button">🔗 비교 링크 복사</button>
      <button class="btn btn--lg" id="againBtn2" type="button">나도 테스트하기</button>
    </div>
    <div class="share-box">
      <input class="input" id="compareUrl" type="text" readonly aria-label="비교 링크" />
      <button class="btn" id="copyCompare3" type="button">복사</button>
    </div>
  </section>

  <section class="section psy-more" aria-labelledby="moreTitle">
    <div class="section__head"><h2 id="moreTitle">다른 심리테스트</h2><span>${TEST_ORDER.length}종</span></div>
    <div class="psy-more__grid" id="moreGrid"></div>
  </section>

  <footer class="foot"><span>${t.emoji} <b>${esc(t.title)}</b></span><span>재미로 보는 테스트입니다 · 전문 심리검사가 아니에요</span></footer>
  `;
}

/* ---------------- 인트로 / 퀴즈 ---------------- */
function renderQuestion() {
  const q = test.questions[state.idx];
  $('#qNo').textContent = `Q${state.idx + 1}`;
  $('#qText').textContent = q.q;
  $('#quizCount').textContent = `${state.idx + 1} / ${test.questions.length}`;
  const pct = Math.round(((state.idx + 1) / test.questions.length) * 100);
  $('#qFill').style.width = `${pct}%`;
  $('#qPct').textContent = `${pct}%`;
  $('#quizBack').classList.toggle('hidden', state.idx === 0);
  $('#qOpts').innerHTML = q.opts
    .map(
      (o, i) => `<button class="q-opt ${state.answers[state.idx] === i ? 'is-on' : ''}" type="button" data-opt="${i}">
        <span class="q-opt__key">${'ABC'[i] || i + 1}</span><span>${esc(o.t)}</span>
      </button>`
    )
    .join('');
  $$('#qOpts .q-opt').forEach((btn) => btn.addEventListener('click', () => pick(Number(btn.dataset.opt))));
  const card = $('#qCard');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
  sync();
}

function startQuiz() {
  state.answers = [];
  state.idx = 0;
  state.typeKey = null;
  state.compare = null;
  const who = $('#quizWho');
  if (who) who.textContent = state.name ? `${state.name}의 답변` : '첫 느낌으로';
  setStage('quiz');
  renderQuestion();
}

function pick(i) {
  state.answers[state.idx] = i;
  $$('#qOpts .q-opt').forEach((btn) => btn.classList.toggle('is-on', Number(btn.dataset.opt) === i));
  if (state.idx < test.questions.length - 1) {
    setTimeout(() => {
      state.idx += 1;
      renderQuestion();
    }, 150);
  } else {
    setTimeout(finish, 190);
  }
}

/* ---------------- 결과 ---------------- */
function axisHtml(axes) {
  return test.axes
    .map((ax, i) => {
      const a = axes[i];
      return `<div class="ax">
        <div class="ax__head">
          <span class="ax__l">${esc(ax.l)} <b>${a.left}%</b></span>
          <span class="ax__r"><b>${a.pct}%</b> ${esc(ax.r)}</span>
        </div>
        <div class="ax__bar"><span class="ax__fill" style="width:${a.pct}%"></span><span class="ax__mid"></span></div>
      </div>`;
    })
    .join('');
}

function extraHtml(type) {
  const blocks = [];
  if (type.keyword) {
    blocks.push(`<div class="extra-kw"><span>2027 키워드</span><b>${esc(type.keyword)}</b>${type.item ? `<em>행운 아이템 · ${esc(type.item)}</em>` : ''}</div>`);
  }
  if (type.swatch) {
    blocks.push(`<div class="extra-color"><span class="extra-color__chip" style="background:${type.swatch}"></span>
      <span><b>${esc(type.name)}</b>${type.energy ? ` · 에너지 레벨 ${type.energy}/5` : ''}${type.scene ? `<br><em>${esc(type.scene)}</em>` : ''}</span></div>`);
  }
  if (type.sample) {
    blocks.push(`<div class="extra-chat"><span>대표 카톡</span><b>${esc(type.sample)}</b>${type.fatigue ? `<em>인간관계 피로도 ${type.fatigue}%</em>` : ''}</div>`);
  }
  if (type.survive) {
    blocks.push(`<div class="extra-survive"><span>예상 생존일</span><b>${esc(type.survive)}</b>${type.item ? `<em>먼저 챙길 것 · ${esc(type.item)}</em>` : ''}</div>`);
  }
  if (type.sign) {
    blocks.push(`<div class="extra-sign"><span>번아웃 신호</span><p>${esc(type.sign)}</p></div>`);
  }
  if (type.rx && type.rx.length) {
    blocks.push(`<div class="extra-rx"><span>${test.slug === 'money' ? '2027 금전운 팁' : '오늘의 처방'}</span><ul>${type.rx.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>`);
  }
  if (!blocks.length) return '';
  return blocks.join('');
}

function matchHtml() {
  const t = test.types[state.typeKey];
  $('#bestArt').innerHTML = emblemFor(test, t.best, 78);
  $('#bestName').textContent = test.types[t.best].name;
  $('#bestDesc').textContent = test.types[t.best].tagline;
  $('#worstArt').innerHTML = emblemFor(test, t.worst, 78);
  $('#worstName').textContent = test.types[t.worst].name;
  $('#worstDesc').textContent = test.types[t.worst].tagline;
}

function resultUrl() {
  return absoluteUrl(`/test/${test.slug}/`, { r: state.typeKey, ...(state.name ? { n: state.name } : {}) });
}
function compareUrl(a, b, an, bn) {
  return absoluteUrl(`/test/${test.slug}/`, { a, b, ...(an ? { an } : {}), ...(bn ? { bn } : {}) });
}

function renderResult({ fromShared = false } = {}) {
  const t = test.types[state.typeKey];
  const accent = typeAccent(test, state.typeKey);
  const card = $('#typeCard');
  card.style.setProperty('--type-accent', accent);
  card.style.setProperty('--type-glow', `${accent}55`);

  $('#resultBanner').classList.toggle('hidden', !fromShared);
  if (fromShared) {
    $('#resultBanner').textContent = `친구 ${state.fromName || '친구'}의 유형과 비교합니다. 아래에서 궁합을 확인하세요.`;
  }

  $('#typeArt').innerHTML = emblemFor(test, state.typeKey, 168);
  $('#typeName').textContent = t.name;
  $('#typeTagline').textContent = t.tagline;
  $('#typeOne').textContent = t.one;

  const chips = [];
  if (t.energy) chips.push(`⚡ 에너지 ${t.energy}/5`);
  if (t.fatigue) chips.push(`😮‍💨 피로도 ${t.fatigue}%`);
  if (t.survive) chips.push(`🏝️ 예상 생존 ${t.survive}`);
  if (t.keyword) chips.push(`✨ ${t.keyword}`);
  chips.push(`${test.questions.length}문항`);
  $('#typeChips').innerHTML = chips.map((c) => `<span class="intro-chip is-soft">${esc(c)}</span>`).join('');

  $('#axesList').innerHTML = axisHtml(state.axes);
  $('#features').innerHTML = t.features.map((f) => `<li>${esc(f)}</li>`).join('');
  $('#extraBody').innerHTML = extraHtml(t);
  $('#extraPanel').classList.toggle('hidden', !$('#extraBody').innerHTML);
  matchHtml();

  const url = resultUrl();
  $('#shareUrl').value = url;
  window.__lastShareUrl = url;

  const box = $('#compareBox');
  if (state.fromType && test.types[state.fromType]) {
    const c = compatOf(test, state.fromType, state.typeKey);
    const fname = state.fromName || '친구';
    const cUrl = compareUrl(state.fromType, state.typeKey, state.fromName, state.name);
    state.compare = { a: state.fromType, b: state.typeKey, an: state.fromName, bn: state.name, ...c, url: cUrl };
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="compare-box__head">
        <span class="compare-box__k">${esc(fname)} × ${esc(state.name || '나')}</span>
        <b class="compare-box__score">${c.score}%</b>
        <span class="compare-box__label">${esc(c.label)}</span>
      </div>
      <p class="note" style="margin:8px 0 0">${esc(fname)}은 <b>${esc(test.types[state.fromType].name)}</b>, 나는 <b>${esc(t.name)}</b>. 겹치는 성향 ${c.same}개 · 다른 성향 ${c.diff}개.</p>
      <div class="share-box" style="margin-top:10px">
        <input class="input" id="compareInlineUrl" type="text" readonly value="${esc(cUrl)}" aria-label="비교 링크" />
        <button class="btn" id="copyCompareInline" type="button">비교 링크 복사</button>
      </div>`;
    $('#copyCompareInline').addEventListener('click', () => share(cUrl, '비교 링크를 복사했어요'));
  } else {
    state.compare = null;
    box.classList.add('hidden');
  }

  savePsyche({
    slug: test.slug,
    title: test.title,
    emoji: test.emoji,
    type: state.typeKey,
    typeName: t.name,
    name: state.name,
    url,
    accent,
  });
  saveRecent({
    app: test.slug,
    title: `${state.name ? `${state.name}은 ` : ''}${t.name}`,
    sub: `${test.navTitle} · ${t.tagline}`,
    url,
  });

  setStage('result');
  history.replaceState(null, '', state.fromType ? compareUrl(state.fromType, state.typeKey, state.fromName, state.name) : url);
  drawCard().catch((e) => console.error('카드 생성 실패', e));
}

function finish() {
  const r = computeType(test, state.answers);
  state.typeKey = r.key;
  state.axes = r.axes;
  renderResult({ fromShared: !!state.fromType });
}

/* ---------------- 비교 화면 ---------------- */
function renderCompare(a, b, an, bn) {
  const ta = test.types[a];
  const tb = test.types[b];
  if (!ta || !tb) return false;
  const c = compatOf(test, a, b);
  state.compare = { a, b, an, bn, ...c };
  state.typeKey = b;
  state.axes = state.axes || axisScores(test, []);
  const url = compareUrl(a, b, an, bn);
  window.__lastShareUrl = url;
  $('#compareHero').innerHTML = `
    <span class="compare-hero__k">${esc(test.emoji)} ${esc(test.navTitle)} 궁합</span>
    <h1 class="compare-hero__title">${esc(an || 'A')} <span>×</span> ${esc(bn || 'B')}</h1>
    <div class="compare-hero__score tier-${c.tier}">${c.score}<small>%</small></div>
    <p class="compare-hero__label">${esc(c.label)}</p>
    <p class="note">겹치는 성향 ${c.same}개 · 다른 성향 ${c.diff}개</p>`;
  $('#compareDuo').innerHTML = [a, b]
    .map((k, i) => `
      <div class="duo__card">
        <div class="duo__art">${emblemFor(test, k, 110)}</div>
        <span class="duo__who">${esc(i === 0 ? an || 'A' : bn || 'B')}</span>
        <b>${esc(test.types[k].name)}</b>
        <p>${esc(test.types[k].tagline)}</p>
      </div>`)
    .join('');
  const rows = [];
  const sameIdx = test.axes.map((_, i) => i).filter((i) => ta.profile[i] === tb.profile[i]);
  const sameNames = sameIdx.map((i) => (ta.profile[i] ? test.axes[i].r : test.axes[i].l));
  rows.push(`<li class="report__item is-ok"><span class="report__q">같은 방향 ${c.same}개</span><span class="report__a">${sameNames.map(esc).join(' · ') || '없음'} — 여기선 설명이 필요 없어요.</span></li>`);
  const diffNames = (c.diffIdx || []).map((i) => `${esc(test.axes[i].l)} ↔ ${esc(test.axes[i].r)}`);
  rows.push(`<li class="report__item"><span class="report__q">다른 방향 ${c.diff}개</span><span class="report__a">${diffNames.join(' · ') || '없음'} — 미리 말해두면 싸움이 줄어요.</span></li>`);
  if (ta.best === b || tb.best === a) {
    rows.push(`<li class="report__item is-ok"><span class="report__q">찰떡 신호</span><span class="report__a">두 유형이 서로를 찰떡 궁합으로 꼽습니다. 이 조합은 설명보다 같이 있는 시간이 답이에요.</span></li>`);
  } else if (ta.worst === b || tb.worst === a) {
    rows.push(`<li class="report__item"><span class="report__q">상극 신호</span><span class="report__a">서로를 상극으로 꼽는 조합입니다. 다르다는 걸 인정하면 오히려 오래 갑니다.</span></li>`);
  } else {
    rows.push(`<li class="report__item"><span class="report__q">관계 팁</span><span class="report__a">${esc(ta.name)}의 찰떡은 ${esc(test.types[ta.best].name)}, ${esc(tb.name)}의 찰떡은 ${esc(test.types[tb.best].name)}. 서로의 ‘찰떡 포인트’를 흉내 내보세요.</span></li>`);
  }
  $('#compareReport').innerHTML = rows.join('');
  $('#compareUrl').value = url;
  setStage('compare');
  history.replaceState(null, '', url);
  drawCompareCard(a, b, an, bn).catch((e) => console.error('궁합 카드 실패', e));
  return true;
}

/* ---------------- 공유 ---------------- */
async function share(url, okMsg) {
  const ok = await copyText(url);
  window.__lastShareUrl = url;
  toast(ok ? okMsg : '복사가 막혔어요. 주소창 링크를 복사해 주세요', ok ? 'ok' : 'warn');
}

/* ---------------- PNG 카드 1080×1920 ---------------- */
function extraLines(type) {
  const out = [];
  if (type.keyword) out.push(`${type.keyword}${type.item ? ` · 행운 아이템 ${type.item}` : ''}`);
  else if (type.survive) out.push(`예상 생존 ${type.survive}${type.item ? ` · 먼저 챙길 것 ${type.item}` : ''}`);
  else if (type.sample) out.push(`${type.sample}${type.fatigue ? `  (피로도 ${type.fatigue}%)` : ''}`);
  else if (type.energy) out.push(`에너지 레벨 ${type.energy}/5`);
  if (type.rx && type.rx[0] && out.length < 2) out.push(type.rx[0]);
  if (type.sign && out.length < 2) out.push(type.sign);
  return out;
}

async function drawCard() {
  const typeKey = state.typeKey;
  const t = test.types[typeKey];
  const accent = typeAccent(test, typeKey);
  const W = 1080;
  const H = 1920;
  const img = await svgToImage(emblemFor(test, typeKey, 460));
  return makeCard({
    app: `psy-${test.slug}`,
    width: W,
    height: H,
    draw: (ctx) => {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, test.theme.bg1);
      bg.addColorStop(0.45, test.theme.bg2);
      bg.addColorStop(1, test.theme.bg3 || test.theme.bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      canvasFrame(ctx, test.frame, W, H, accent, test.theme.accent2);

      const glow = ctx.createRadialGradient(W / 2, 330, 30, W / 2, 330, 620);
      glow.addColorStop(0, `${accent}55`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      /* 헤더 */
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      setFont(ctx, 24, 800);
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.fillText(`${test.no} · ${test.emoji} ${test.navTitle}`, 84, 96);
      setFont(ctx, 22, 700);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255,255,255,.42)';
      ctx.fillText('바이럴 놀이터', W - 84, 96);
      ctx.textAlign = 'center';

      /* 아트 */
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.5)';
      ctx.shadowBlur = 48;
      ctx.shadowOffsetY = 20;
      ctx.drawImage(img, W / 2 - 200, 132, 400, 400);
      ctx.restore();

      /* 이름 */
      setFont(ctx, t.name.length > 12 ? 62 : 76, 900);
      ctx.fillStyle = '#ffffff';
      const nameLines = wrapLines(ctx, t.name, W - 160);
      let y = 610;
      nameLines.slice(0, 2).forEach((line) => {
        ctx.fillText(line, W / 2, y);
        y += 74;
      });

      setFont(ctx, 32, 700);
      ctx.fillStyle = accent;
      ctx.fillText(t.tagline, W / 2, y + 6);
      y += 44;

      if (state.name) {
        setFont(ctx, 24, 600);
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillText(`${state.name}님의 결과`, W / 2, y + 4);
        y += 34;
      }

      /* 한 줄 */
      const qY = y + 10;
      roundRect(ctx, 80, qY, W - 160, 132, 24);
      ctx.fillStyle = 'rgba(255,255,255,.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.13)';
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 26, 600);
      ctx.fillStyle = '#f6f1ff';
      wrapLines(ctx, t.one, W - 240).slice(0, 2).forEach((line, i) => {
        ctx.fillText(line, W / 2, qY + 62 + i * 38);
      });

      /* 성향 게이지 */
      let gy = qY + 186;
      ctx.textAlign = 'left';
      setFont(ctx, 22, 900);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillText('성향 게이지', 84, gy);
      gy += 34;
      test.axes.forEach((ax, i) => {
        const a = state.axes[i] || { pct: 50, left: 50 };
        setFont(ctx, 22, 700);
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,.72)';
        ctx.fillText(`${ax.ll} ${a.left}%`, 84, gy + 18);
        ctx.textAlign = 'right';
        ctx.fillStyle = accent;
        ctx.fillText(`${a.pct}% ${ax.rl}`, W - 84, gy + 18);
        const barY = gy + 30;
        roundRect(ctx, 84, barY, W - 168, 12, 6);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fill();
        const w = ((W - 168) * a.pct) / 100;
        roundRect(ctx, 84, barY, Math.max(12, w), 12, 6);
        const g = ctx.createLinearGradient(84, 0, 84 + (W - 168), 0);
        g.addColorStop(0, `${test.theme.accent2}88`);
        g.addColorStop(1, accent);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.fillRect(W / 2 - 1, barY - 4, 2, 20);
        gy += 62;
      });

      /* 팩폭 */
      gy += 22;
      ctx.textAlign = 'left';
      setFont(ctx, 24, 900);
      ctx.fillStyle = accent;
      ctx.fillText('팩폭 특징', 84, gy);
      gy += 14;
      t.features.forEach((f, i) => {
        roundRect(ctx, 80, gy, W - 160, 74, 16);
        ctx.fillStyle = 'rgba(255,255,255,.045)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(116, gy + 37, 15, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        setFont(ctx, 19, 900);
        ctx.fillStyle = '#14102a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 116, gy + 38);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        setFont(ctx, 23, 600);
        ctx.fillStyle = '#f2ecff';
        wrapLines(ctx, f, W - 260).slice(0, 2).forEach((line, li) => {
          ctx.fillText(line, 148, gy + 34 + li * 28);
        });
        gy += 84;
      });

      /* 궁합 */
      gy += 8;
      roundRect(ctx, 80, gy, W - 160, 118, 20);
      ctx.fillStyle = 'rgba(110,243,182,.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110,243,182,.26)';
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 18, 800);
      ctx.fillStyle = '#6ef3b6';
      ctx.fillText('찰떡 궁합', 116, gy + 38);
      setFont(ctx, 27, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(test.types[t.best].name, 116, gy + 76);
      setFont(ctx, 18, 800);
      ctx.fillStyle = '#ff9dbb';
      ctx.fillText('상극', 580, gy + 38);
      setFont(ctx, 27, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(test.types[t.worst].name, 580, gy + 76);
      gy += 138;

      /* 비교 or 한 줄 처방 */
      ctx.textAlign = 'center';
      if (state.fromType && state.compare) {
        roundRect(ctx, 80, gy, W - 160, 96, 20);
        ctx.fillStyle = 'rgba(255,255,255,.07)';
        ctx.fill();
        setFont(ctx, 24, 800);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`${state.compare.an || '친구'} ${test.types[state.fromType].name} × 나 ${t.name}`, W / 2, gy + 40);
        setFont(ctx, 26, 900);
        ctx.fillStyle = accent;
        ctx.fillText(`궁합 ${state.compare.score}% · ${state.compare.label}`, W / 2, gy + 76);
      } else {
        const lines = extraLines(t);
        if (lines.length) {
          roundRect(ctx, 80, gy, W - 160, 100, 20);
          ctx.fillStyle = 'rgba(255,255,255,.05)';
          ctx.fill();
          setFont(ctx, 24, 700);
          ctx.fillStyle = '#efe9ff';
          lines.slice(0, 2).forEach((line, i) => {
            wrapLines(ctx, line, W - 240).slice(0, 1).forEach((l) => ctx.fillText(l, W / 2, gy + 42 + i * 34));
          });
        }
      }

      /* 푸터 */
      setFont(ctx, 23, 700);
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.fillText('친구 유형과 비교하면 궁합이 나옵니다', W / 2, 1812);
      setFont(ctx, 19, 600);
      ctx.fillStyle = 'rgba(255,255,255,.34)';
      ctx.fillText(`바이럴 놀이터 · ${test.title}`, W / 2, 1858);
    },
  });
}

async function drawCompareCard(a, b, an, bn) {
  const c = compatOf(test, a, b);
  const W = 1080;
  const H = 1920;
  const imgA = await svgToImage(emblemFor(test, a, 360));
  const imgB = await svgToImage(emblemFor(test, b, 360));
  const accentA = typeAccent(test, a);
  const accentB = typeAccent(test, b);
  return makeCard({
    app: `psy-${test.slug}-compare`,
    width: W,
    height: H,
    draw: (ctx) => {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, test.theme.bg1);
      bg.addColorStop(0.45, test.theme.bg2);
      bg.addColorStop(1, test.theme.bg3 || test.theme.bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      canvasFrame(ctx, test.frame, W, H, accentA, accentB);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      setFont(ctx, 24, 800);
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.fillText(`${test.no} · ${test.emoji} 궁합 리포트`, W / 2, 100);

      setFont(ctx, t1size(an), 900);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${an || 'A'} × ${bn || 'B'}`, W / 2, 186);

      setFont(ctx, 22, 700);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillText(test.title, W / 2, 226);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 40;
      ctx.drawImage(imgA, 110, 280, 330, 330);
      ctx.drawImage(imgB, W - 440, 280, 330, 330);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(W / 2, 452, 62, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(12,6,24,.82)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.24)';
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 34, 900);
      ctx.fillStyle = '#fff';
      ctx.fillText('VS', W / 2, 464);

      setFont(ctx, 28, 800);
      ctx.fillStyle = accentA;
      ctx.fillText(test.types[a].name, 275, 664);
      ctx.fillStyle = accentB;
      ctx.fillText(test.types[b].name, W - 275, 664);

      setFont(ctx, 130, 900);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${c.score}`, W / 2, 860);
      setFont(ctx, 40, 900);
      ctx.fillStyle = accentA;
      ctx.fillText('%', W / 2 + 96, 860);

      setFont(ctx, 34, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(c.label, W / 2, 930);
      setFont(ctx, 22, 600);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText(`겹치는 성향 ${c.same}개 · 다른 성향 ${c.diff}개`, W / 2, 976);

      /* 두 사람 요약 */
      let y = 1050;
      [a, b].forEach((k, i) => {
        const t = test.types[k];
        roundRect(ctx, 80, y, W - 160, 150, 22);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fill();
        ctx.textAlign = 'left';
        setFont(ctx, 20, 800);
        ctx.fillStyle = 'rgba(255,255,255,.5)';
        ctx.fillText(i === 0 ? (an || 'A') : (bn || 'B'), 116, y + 38);
        setFont(ctx, 28, 900);
        ctx.fillStyle = i === 0 ? accentA : accentB;
        ctx.fillText(t.name, 116, y + 76);
        setFont(ctx, 22, 600);
        ctx.fillStyle = 'rgba(255,255,255,.66)';
        wrapLines(ctx, t.tagline, W - 260).slice(0, 2).forEach((line, li) => ctx.fillText(line, 116, y + 110 + li * 30));
        ctx.textAlign = 'center';
        y += 172;
      });

      /* 팁 */
      const diffNames = (c.diffIdx || []).map((i) => `${test.axes[i].ll}↔${test.axes[i].rl}`).join(' · ') || '없음';
      roundRect(ctx, 80, y, W - 160, 190, 22);
      ctx.fillStyle = 'rgba(255,255,255,.04)';
      ctx.fill();
      ctx.textAlign = 'left';
      setFont(ctx, 20, 900);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText('이 조합 설명서', 116, y + 40);
      setFont(ctx, 22, 600);
      ctx.fillStyle = '#efe9ff';
      const tips = [
        `다른 방향: ${diffNames}`,
        `${test.types[a].name}의 찰떡은 ${test.types[test.types[a].best].name}`,
        `${test.types[b].name}의 찰떡은 ${test.types[test.types[b].best].name}`,
      ];
      tips.forEach((line, i) => {
        wrapLines(ctx, line, W - 240).slice(0, 1).forEach((l) => ctx.fillText(l, 116, y + 84 + i * 36));
      });

      ctx.textAlign = 'center';
      setFont(ctx, 23, 700);
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.fillText('너희 조합 몇 %인지 친구에게 보내보세요', W / 2, 1800);
      setFont(ctx, 19, 600);
      ctx.fillStyle = 'rgba(255,255,255,.34)';
      ctx.fillText(`바이럴 놀이터 · ${test.title}`, W / 2, 1852);
    },
  });
}

function t1size(name) {
  return String(name || 'A').length > 8 ? 56 : 68;
}

/* ---------------- 다른 테스트 ---------------- */
function renderMore() {
  import('./psycho-data.js').then(({ PSYCHO_CARDS }) => {
    const others = PSYCHO_CARDS.filter((c) => c.slug !== test.slug).slice(0, 4);
    const box = document.getElementById('moreGrid');
    if (!box) return;
    box.innerHTML = others
      .map(
        (c) => `<a class="psy-more__card" href="${c.path}" style="--card-accent:${c.accent};--card-tint:${c.tint}">
          <span class="psy-more__emoji">${c.emoji}</span>
          <span class="psy-more__body"><b>${esc(c.short)}</b><small>${c.questions}문항 · ${c.types}유형</small></span>
          <span class="psy-more__arrow">→</span>
        </a>`
      )
      .join('');
  });
}

/* ---------------- 부팅 ---------------- */
function parseParams() {
  const p = new URLSearchParams(location.search);
  return {
    r: p.get('r') || '',
    n: (p.get('n') || '').slice(0, 10),
    a: p.get('a') || '',
    b: p.get('b') || '',
    an: (p.get('an') || '').slice(0, 10),
    bn: (p.get('bn') || '').slice(0, 10),
  };
}

export function run(slug) {
  test = TESTS[slug];
  if (!test) {
    document.getElementById('psyRoot').innerHTML = '<div class="empty">테스트를 찾지 못했습니다. <a href="/#test">목록으로</a></div>';
    return;
  }
  applyTheme(test);
  document.title = `${test.title} | 바이럴 놀이터`;
  document.body.dataset.app = `psy-${slug}`;
  const frame = document.getElementById('psyFrame');
  if (frame) frame.innerHTML = pageFrameSvg(test.frame, test.theme.accent, test.theme.accent2);

  renderShell();
  renderMore();

  const p = parseParams();
  state.name = p.n;
  state.fromType = test.types[p.r] ? p.r : null;
  state.fromName = p.n;

  /* 이벤트 */
  $('#startBtn').addEventListener('click', () => {
    state.name = ($('#psyName').value || '').trim().slice(0, 10);
    startQuiz();
  });
  $('#sharedStartBtn').addEventListener('click', () => {
    state.name = ($('#psyName2').value || '').trim().slice(0, 10);
    startQuiz();
  });
  $('#quizBack').addEventListener('click', () => {
    if (state.idx === 0) return;
    state.idx -= 1;
    renderQuestion();
  });
  $('#againBtn').addEventListener('click', () => {
    state.fromType = null;
    state.fromName = '';
    state.compare = null;
    history.replaceState(null, '', `/test/${test.slug}/`);
    setStage('intro');
    sync();
  });
  $('#againBtn2').addEventListener('click', () => {
    state.fromType = null;
    state.fromName = '';
    state.compare = null;
    history.replaceState(null, '', `/test/${test.slug}/`);
    setStage('intro');
    sync();
  });
  const savePng = async () => {
    try {
      if (!window.__cardUrl) await drawCard();
      downloadCard(`${test.navTitle}-${test.types[state.typeKey].name}.png`);
    } catch (e) {
      console.error(e);
      toast('이미지 생성에 실패했어요', 'warn');
    }
  };
  $('#savePng').addEventListener('click', savePng);
  $('#savePngCompare').addEventListener('click', async () => {
    try {
      if (!window.__cardUrl || !String(window.__card.app).includes('compare')) {
        const c = state.compare;
        await drawCompareCard(c.a, c.b, c.an, c.bn);
      }
      downloadCard(`${test.navTitle}-궁합.png`);
    } catch (e) {
      console.error(e);
      toast('이미지 생성에 실패했어요', 'warn');
    }
  });
  $('#copyLink').addEventListener('click', () => share($('#shareUrl').value, '내 결과 링크를 복사했어요'));
  $('#copyLink2').addEventListener('click', () => share($('#shareUrl').value, '내 결과 링크를 복사했어요'));
  const copyCompare = () => {
    const c = state.compare;
    const url = c ? c.url : compareUrl(state.typeKey, state.typeKey, state.name, '');
    share(url, '친구와 비교 링크를 복사했어요');
  };
  $('#copyCompare').addEventListener('click', copyCompare);
  $('#copyCompare2').addEventListener('click', () => share($('#compareUrl').value, '비교 링크를 복사했어요'));
  $('#copyCompare3').addEventListener('click', () => share($('#compareUrl').value, '비교 링크를 복사했어요'));

  /* 복원 */
  if (test.types[p.a] && test.types[p.b]) {
    renderCompare(p.a, p.b, p.an, p.bn);
  } else if (state.fromType) {
    const f = test.types[state.fromType];
    const shared = $('#sharedCard');
    shared.style.setProperty('--type-accent', typeAccent(test, state.fromType));
    shared.style.setProperty('--type-glow', `${typeAccent(test, state.fromType)}55`);
    $('#sharedArt').innerHTML = emblemFor(test, state.fromType, 168);
    $('#sharedName').textContent = f.name;
    $('#sharedTagline').textContent = f.tagline;
    $('#sharedOne').textContent = f.one;
    $('#sharedBanner').textContent = `${p.n || '친구'}님이 보낸 결과예요. 나도 하면 궁합이 나옵니다.`;
    setStage('shared');
  } else {
    setStage('intro');
  }
  window.__psycheReady = true;
  sync();
}

export { TESTS, TEST_ORDER };
