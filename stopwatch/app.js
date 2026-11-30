import {
  $, $$, loadApp, toast, copyText, saveRecent, saveBest,
} from '../assets/js/core.js';
import {
  topPercent, topText, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('stopwatch');
document.title = '눈 감고 10.00초 맞추기 · 감각 챌린지 | 바이럴 놀이터';

/* 오차(ms, 낮을수록 좋음) → 상위 % (자체 추정 분포) */
const TABLE = [
  { v: 10, top: 1 }, { v: 30, top: 4 }, { v: 60, top: 10 }, { v: 120, top: 25 },
  { v: 250, top: 50 }, { v: 450, top: 75 }, { v: 800, top: 90 }, { v: 2000, top: 98 },
];
const GRADES = [
  { max: 30, name: '인간 스톱워치', line: '이건 거의 반칙입니다. 생일 파티 초 재주세요.' },
  { max: 80, name: '타고난 감각', line: '상위 10% 감각. 충분히 자랑할 만합니다.' },
  { max: 150, name: '꽤 정확', line: '평균보다 정확합니다. 5.00초 모드도 해 보세요.' },
  { max: 300, name: '평균', line: '한 번 더 하면 확실히 줄어듭니다. 감각은 금방 옵니다.' },
  { max: 600, name: '감각 훈련 필요', line: '마음속으로 “하나 둘 셋”을 세어 보세요. 훨씬 정확해집니다.' },
  { max: 999999, name: '시간은 흐른다', line: '시간은 주관적이라는 걸 몸으로 증명하셨습니다.' },
];
const TRIES = 3;
const COUNTDOWN_MS = 3000;

const st = {
  stage: 'intro', name: '나', mode: 10000,
  phase: 'idle', // idle | countdown | blind | ended
  attempts: [], // {target, actual, err, signed}
  targetMs: 10000, t0: 0, countdownEnd: 0,
  best: null, top: null, grade: null, ch: null, verdict: null, bestIdx: -1,
};
const params = new URLSearchParams(location.search);
let cdTimer = null;
let cdTick = null;

function sync() {
  window.__stopwatch = {
    stage: st.stage,
    mode: st.mode,
    phase: st.phase,
    attempts: st.attempts.map((a) => ({ ...a })),
    targetMs: st.targetMs,
    t0: st.t0,
    countdownEnd: st.countdownEnd,
    best: st.best,
    top: st.top,
    grade: st.grade ? st.grade.name : null,
    challenge: st.ch,
    verdict: st.verdict ? st.verdict.result : null,
    name: st.name,
  };
  window.__stage = st.stage;
}

function show(view) {
  ['introView', 'playView', 'resultView'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== view);
  });
  st.stage = { introView: 'intro', playView: 'play', resultView: 'result' }[view];
  sync();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function gradeOf(err) {
  return GRADES.find((g) => err <= g.max) || GRADES[GRADES.length - 1];
}
const sec = (ms) => (ms / 1000).toFixed(2);

function renderTries() {
  $('#tryDots').innerHTML = Array.from({ length: TRIES })
    .map((_, i) => {
      const a = st.attempts[i];
      return `<span class="rounds__dot ${a ? 'is-on' : ''}">${a ? `${a.err}` : i + 1}</span>`;
    })
    .join('');
  const n = Math.min(st.attempts.length + 1, TRIES);
  $('#tryCount').textContent = `${n} / ${TRIES}`;
  $('#tryFill').style.width = `${(st.attempts.length / TRIES) * 100}%`;
}

/* ---------------- 진행 ---------------- */
function beginTry() {
  if (st.attempts.length >= TRIES) {
    finish();
    return;
  }
  st.phase = 'countdown';
  st.targetMs = st.mode;
  st.countdownEnd = performance.now() + COUNTDOWN_MS;
  $('#swLabel').textContent = '준비';
  $('#swBig').textContent = '3';
  $('#swHint').textContent = '숫자가 사라진 뒤부터 세세요';
  $('#goBtn').disabled = true;
  $('#goBtn').textContent = '카운트다운…';
  sync();
  renderTries();

  const arena = $('#arena');
  arena.classList.add('is-wait');
  clearInterval(cdTick);
  cdTick = setInterval(() => {
    const left = Math.max(0, st.countdownEnd - performance.now());
    const n = Math.ceil(left / 1000);
    $('#swBig').textContent = n > 0 ? String(n) : '0';
  }, 80);

  clearTimeout(cdTimer);
  cdTimer = setTimeout(() => {
    clearInterval(cdTick);
    st.phase = 'blind';
    st.t0 = performance.now();
    arena.classList.remove('is-wait');
    arena.classList.add('is-go');
    $('#swLabel').textContent = '지금부터';
    $('#swBig').textContent = '??.??';
    $('#swHint').textContent = '목표에 왔다 싶으면 아래 STOP';
    $('#goBtn').disabled = false;
    $('#goBtn').textContent = '■ STOP';
    $('#goBtn').classList.add('btn--primary');
    sync();
  }, COUNTDOWN_MS);
}

function stopTry() {
  if (st.phase !== 'blind') return;
  const actual = performance.now() - st.t0;
  const target = st.targetMs;
  const signed = Math.round(actual - target);
  const err = Math.abs(signed);
  st.phase = 'idle';
  st.attempts.push({ target, actual: Math.round(actual), err, signed });
  const arena = $('#arena');
  arena.classList.remove('is-go');
  $('#swLabel').textContent = '기록';
  $('#swBig').innerHTML = `${sec(actual)}<span class="arena__unit">초</span>`;
  $('#swHint').textContent = `목표 ${sec(target)}초 · 오차 ${signed > 0 ? '+' : ''}${signed}ms (${signed > 0 ? '늦게' : signed < 0 ? '빠르게' : '정확'} 멈춤)`;
  $('#goBtn').disabled = true;
  $('#goBtn').textContent = '다음 시도 준비 중…';
  $('#goBtn').classList.remove('btn--primary');
  renderTries();
  sync();

  setTimeout(() => {
    if (st.stage !== 'play') return;
    if (st.attempts.length >= TRIES) finish();
    else {
      $('#goBtn').disabled = false;
      $('#goBtn').textContent = `시도 ${st.attempts.length + 1} 시작`;
      $('#swLabel').textContent = '준비';
      $('#swBig').textContent = '--.--';
      $('#swHint').textContent = '버튼을 누르면 3초 뒤 시작됩니다';
    }
  }, 1400);
}

function finish() {
  if (!st.attempts.length) return;
  const best = st.attempts.reduce((a, b) => (b.err < a.err ? b : a), st.attempts[0]);
  st.bestIdx = st.attempts.indexOf(best);
  st.best = best;
  const top = topPercent(TABLE, best.err);
  const grade = gradeOf(best.err);
  st.top = top;
  st.grade = grade;
  saveBest(st.mode === 10000 ? 'stopwatch' : 'stopwatch5s', {
    score: best.err, label: `${best.err}ms 오차`, sub: `${sec(st.mode)}초 모드 · ${topText(top)}`,
  });

  const dir = best.signed > 0 ? '늦게 (+)' : best.signed < 0 ? '빠르게 (−)' : '정확';
  $('#modeLabel').textContent = `${sec(st.mode)}초 · 최고 기록`;
  $('#bestErr').innerHTML = `${best.err}<small>ms 오차</small>`;
  $('#gradeValue').textContent = `${grade.name} · ${topText(top)}`;
  $('#topLine').textContent = `3회 중 최고 · ${grade.line}`;
  $('#targetValue').textContent = `${sec(st.mode)}초`;
  $('#actualValue').innerHTML = `${sec(best.actual)}<small>초</small>`;
  $('#dirValue').textContent = dir;
  $('#tryList').innerHTML = st.attempts
    .map((a, i) => `<li class="${i === st.bestIdx ? 'is-best' : ''}"><span>시도 ${i + 1} · ${sec(a.actual)}초</span><b>${a.signed > 0 ? '+' : ''}${a.signed}ms</b></li>`)
    .join('');

  st.verdict = st.ch ? judge(best.err, st.ch.s, { lowerBetter: true, unit: 'ms' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  st.phase = 'ended';
  sync();
  show('resultView');
  saveRecent({
    app: 'stopwatch',
    title: `${sec(st.mode)}초 · 오차 ${best.err}ms`,
    sub: `${grade.name} · ${topText(top)}`,
    url: challengeLink(),
  });
  buildCard();
}

function challengeLink() {
  return makeChallengeUrl('/stopwatch/', {
    k: 'stopwatch', n: st.name, s: st.best.err,
    l: `${sec(st.mode)}초 · 오차 ${st.best.err}ms`, p: st.top, x: st.mode,
  });
}

function renderVerdict() {
  const box = $('#verdictBox');
  if (!st.ch) {
    box.className = 'hidden';
    box.innerHTML = '';
    return;
  }
  if (!st.verdict) {
    box.className = 'verdict verdict--tie';
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 오차 ${st.ch.s}ms</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 오차 ${st.best.err}ms vs ${st.ch.n}님 ${st.ch.s}ms</span>
    <span class="verdict__sub">${st.verdict.diffText} · ${st.ch.l || ''}</span>`;
}

async function buildCard() {
  try {
    await makeResultCard({
      app: 'stopwatch',
      emoji: '⏱️',
      accent: '#6EF3B6',
      title: `눈 감고 ${sec(st.mode)}초 맞추기`,
      valueText: `${st.best.err}ms`,
      caption: `목표 ${sec(st.mode)}초 · 멈춘 시간 ${sec(st.best.actual)}초 (${st.best.signed > 0 ? '+' : ''}${st.best.signed}ms)`,
      top: st.top,
      grade: st.grade.name,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch
        ? [{ k: '나', v: `${st.best.err}ms`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}ms` }]
        : null,
      line: st.grade.line,
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

/* ---------------- 이벤트 ---------------- */
$$('#modeGroup button').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('#modeGroup button').forEach((b) => b.classList.toggle('is-on', b === btn));
    st.mode = Number(btn.dataset.mode);
    if (st.stage === 'intro') sync();
  });
});

$('#startBtn').addEventListener('click', () => {
  st.name = readName($('#playerName'), st.ch ? '도전자' : '나');
  st.attempts = [];
  st.verdict = null;
  st.best = null;
  st.top = null;
  show('playView');
  renderTries();
  beginTry();
});

$('#goBtn').addEventListener('click', () => {
  if (st.phase === 'blind') stopTry();
  else if (st.phase === 'idle' && st.stage === 'play') beginTry();
});

$('#retryBtn').addEventListener('click', () => {
  st.attempts = [];
  st.verdict = null;
  st.best = null;
  st.top = null;
  show('playView');
  renderTries();
  beginTry();
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'stopwatch' || !window.__card.ok) {
      await buildCard();
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `10초챌린지-${st.best.err}ms.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.__lastDownload = { filename: a.download, length: window.__cardUrl.length, at: Date.now() };
    toast('승패 카드 PNG 저장을 시작했어요');
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyChallenge() {
  const url = $('#challengeUrl').value || challengeLink();
  fillShare($('#challengeUrl'), url);
  const ok = await copyText(url);
  toast(ok ? '도전장 링크를 복사했어요!' : '복사가 막혔어요. 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyChallenge').addEventListener('click', copyChallenge);
$('#shareAgain').addEventListener('click', copyChallenge);

function boot() {
  st.ch = readChallenge(params, 'stopwatch');
  if (st.ch) {
    if (st.ch.x === 5000 || st.ch.x === 10000) {
      st.mode = st.ch.x;
      $$('#modeGroup button').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.mode) === st.mode));
    }
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}ms 오차`,
      metricLabel: '감각 오차',
      sub: `감각 배틀 · ${st.ch.n}님보다 오차가 작으면 WIN${st.ch.x ? ` · 같은 ${sec(st.ch.x)}초 모드` : ''}`,
    });
  }
  sync();
  window.__stopwatchReady = true;
}
boot();
