import {
  $, loadApp, toast, copyText, saveRecent, saveBest,
} from '../assets/js/core.js';
import {
  topPercent, topText, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('memory');
document.title = '순간 기억력 넘버 챌린지 · 두뇌 나이 | 바이럴 놀이터';

/* Human Benchmark Number Memory 분포(중앙값 9자리) 기반 상위 % 표 */
const TABLE = [
  { v: 4, top: 99 }, { v: 5, top: 98 }, { v: 6, top: 96 }, { v: 7, top: 90 },
  { v: 8, top: 75 }, { v: 9, top: 50 }, { v: 10, top: 25 }, { v: 12, top: 10 },
  { v: 15, top: 3 }, { v: 18, top: 1 },
];
const AGES = [
  { d: 3, age: 68 }, { d: 4, age: 64 }, { d: 5, age: 58 }, { d: 6, age: 50 },
  { d: 7, age: 40 }, { d: 8, age: 34 }, { d: 9, age: 28 }, { d: 10, age: 24 },
  { d: 11, age: 20 }, { d: 12, age: 18 },
];
const START_DIGITS = 3;
const GRADES = [
  { min: 12, name: '기억 천재', line: '상위 10% 안. 이건 두뇌가 아니라 저장장치입니다.' },
  { min: 10, name: '상위 두뇌', line: '상위 25% 안. 회의실에서 숫자 하나는 다 기억합니다.' },
  { min: 9, name: '평균', line: '딱 평균(중앙값 9자리). 10자리부터가 상위 25%입니다.' },
  { min: 8, name: '평균 아래', line: '평균까지 한 칸. 숫자를 3개씩 끊어 읽으면 금방 올라갑니다.' },
  { min: 6, name: '조금 아쉬움', line: '집중이 흐트러졌을 때 나오는 점수. 조용한 곳에서 다시!' },
  { min: 0, name: '눈 감고 하셨나요', line: '3자리부터 다시. 숫자를 리듬으로 묶어 읽으면 쉬워집니다.' },
];

const st = {
  stage: 'intro', name: '나', phase: 'idle',
  level: 0, digits: 0, target: '', history: [],
  shownAt: 0, showMs: 0, best: null, top: null, grade: null,
  ch: null, verdict: null,
};
const params = new URLSearchParams(location.search);
let hideTimer = null;
let rafId = 0;

function sync() {
  window.__memory = {
    stage: st.stage, phase: st.phase, level: st.level, digits: st.digits,
    target: st.target, history: st.history.slice(),
    top: st.top, grade: st.grade ? st.grade.name : null,
    challenge: st.ch, verdict: st.verdict ? st.verdict.result : null, name: st.name,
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

function gradeOf(d) {
  return GRADES.find((g) => d >= g.min) || GRADES[GRADES.length - 1];
}
function ageOf(d) {
  const row = [...AGES].reverse().find((r) => d >= r.d);
  return row ? row.age : 16;
}
function randomDigits(n) {
  let s = String(1 + Math.floor(Math.random() * 9));
  while (s.length < n) s += String(Math.floor(Math.random() * 10));
  return s;
}

function renderLevelList() {
  $('#levelList').innerHTML = st.history
    .slice()
    .reverse()
    .map((h) => `<li class="${h.ok ? 'is-best' : ''}"><span>${h.d}자리</span><b>${h.ok ? '성공' : '실패'}</b></li>`)
    .join('');
}

/* ---------------- 진행 ---------------- */
function nextLevel() {
  st.level = st.digits + 1;
  st.digits = st.level;
  st.target = randomDigits(st.digits);
  st.phase = 'show';
  st.showMs = Math.min(6000, 800 + st.digits * 450);
  st.shownAt = performance.now();
  sync();

  $('#levelCount').textContent = `${st.digits}자리`;
  $('#memLabel').textContent = '기억하세요';
  $('#memNumber').textContent = st.target;
  $('#memNumber').style.color = '';
  $('#memHint').textContent = `${(st.showMs / 1000).toFixed(1)}초 뒤 사라집니다`;
  $('#readyRow').classList.remove('hidden');
  $('#inputRow').classList.add('hidden');
  $('#memInput').value = '';
  renderLevelList();

  cancelAnimationFrame(rafId);
  const tick = () => {
    const left = Math.max(0, st.showMs - (performance.now() - st.shownAt));
    $('#showFill').style.width = `${(left / st.showMs) * 100}%`;
    if (left > 0 && st.phase === 'show') rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (st.phase === 'show') toInput();
  }, st.showMs);
}

function toInput() {
  if (st.phase !== 'show') return;
  clearTimeout(hideTimer);
  cancelAnimationFrame(rafId);
  st.phase = 'input';
  sync();
  $('#memLabel').textContent = '입력하세요';
  $('#memNumber').textContent = '????';
  $('#memNumber').style.color = 'rgba(255,255,255,.28)';
  $('#showFill').style.width = '0%';
  $('#memHint').textContent = `${st.digits}자리 숫자를 그대로 입력`;
  $('#readyRow').classList.add('hidden');
  $('#inputRow').classList.remove('hidden');
  const input = $('#memInput');
  input.maxLength = st.digits + 2;
  input.focus();
}

function submit() {
  if (st.phase !== 'input') return;
  const value = ($('#memInput').value || '').replace(/[^0-9]/g, '');
  const ok = value === st.target;
  st.history.push({ d: st.digits, ok, target: st.target, value });
  st.phase = 'idle';
  sync();
  if (ok) {
    $('#memNumber').textContent = '정답!';
    $('#memNumber').style.color = '#6ef3b6';
    $('#memHint').textContent = `${st.digits}자리 성공 — 다음 자릿수로`;
    $('#inputRow').classList.add('hidden');
    renderLevelList();
    setTimeout(() => {
      if (st.stage === 'play') nextLevel();
    }, 900);
  } else {
    finish();
  }
}

function finish() {
  const digits = Math.max(0, st.digits - 1);
  st.phase = 'ended';
  const top = topPercent(TABLE, digits);
  const grade = gradeOf(digits);
  const age = ageOf(digits);
  st.top = top;
  st.grade = grade;
  st.challengeDigits = digits;
  saveBest('memory', { score: digits, label: `${digits}자리`, sub: `${grade.name} · 두뇌 나이 ${age}세` });

  $('#digitsValue').innerHTML = `${digits}<small>자리</small>`;
  $('#gradeValue').textContent = `${grade.name} · ${topText(top)}`;
  $('#topLine').textContent = `${digits}자리 기억 — ${grade.line}`;
  $('#brainAge').innerHTML = `${age}<small>세</small>`;
  $('#finalLevel').textContent = `${st.level}자리에서 실패`;
  $('#resultLevels').innerHTML = st.history
    .slice()
    .reverse()
    .map((h) => `<li class="${h.ok ? 'is-best' : ''}"><span>${h.d}자리 · ${h.ok ? '성공' : `입력 ${h.value || '(없음)'}`}</span><b>${h.ok ? '✓' : `정답 ${h.target}`}</b></li>`)
    .join('');

  st.verdict = st.ch ? judge(digits, st.ch.s, { lowerBetter: false, unit: '자리' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  sync();
  show('resultView');
  saveRecent({
    app: 'memory',
    title: `기억력 ${digits}자리`,
    sub: `${grade.name} · 두뇌 나이 ${age}세`,
    url: challengeLink(),
  });
  buildCard(digits, grade, age);
}

function challengeLink() {
  return makeChallengeUrl('/memory/', {
    k: 'memory', n: st.name, s: st.challengeDigits, l: `${st.challengeDigits}자리`, p: st.top,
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 ${st.ch.s}자리</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.challengeDigits}자리 vs ${st.ch.n}님 ${st.ch.s}자리</span>
    <span class="verdict__sub">${st.verdict.diffText}</span>`;
}

async function buildCard(digits, grade, age) {
  try {
    await makeResultCard({
      app: 'memory',
      emoji: '🧠',
      accent: '#B49CFF',
      title: '순간 기억력 넘버',
      valueText: `${digits}자리`,
      caption: `두뇌 나이 ${age}세 · ${st.level}자리에서 실패`,
      top: st.top,
      grade: grade.name,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch
        ? [{ k: '나', v: `${digits}자리`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}자리` }]
        : null,
      line: grade.line,
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

/* ---------------- 이벤트 ---------------- */
$('#startBtn').addEventListener('click', () => {
  st.name = readName($('#playerName'), st.ch ? '도전자' : '나');
  st.level = START_DIGITS;
  st.digits = START_DIGITS - 1;
  st.history = [];
  st.verdict = null;
  st.top = null;
  show('playView');
  nextLevel();
});

$('#readyBtn').addEventListener('click', toInput);
$('#submitBtn').addEventListener('click', submit);
$('#memInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submit();
  }
});
$('#memInput').addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/[^0-9]/g, '').slice(0, st.digits + 2);
});

$('#retryBtn').addEventListener('click', () => {
  st.level = START_DIGITS;
  st.digits = START_DIGITS - 1;
  st.history = [];
  st.verdict = null;
  st.top = null;
  show('playView');
  nextLevel();
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'memory' || !window.__card.ok) {
      await buildCard(st.challengeDigits, st.grade, ageOf(st.challengeDigits));
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `기억력-${st.challengeDigits}자리.png`;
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
  st.ch = readChallenge(params, 'memory');
  if (st.ch) {
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}자리`,
      metricLabel: '기억 자릿수',
      sub: `기억력 배틀 · ${st.ch.n}님 자릿수를 넘으면 WIN`,
    });
  }
  sync();
  window.__memoryReady = true;
}
boot();
