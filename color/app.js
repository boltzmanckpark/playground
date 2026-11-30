import {
  $, loadApp, toast, copyText, saveRecent, saveBest,
} from '../assets/js/core.js';
import {
  topPercent, topText, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('color');
document.title = '절대 색감 테스트 · 60초 타임어택 | 바이럴 놀이터';

/* 쿠쿠쿠베 공개 기준점(31+ 매의 눈 / 21~30 정상 / 15~20 평균 이하)을 따르는 상위 % 표 */
const TABLE = [
  { v: 6, top: 97 }, { v: 10, top: 91 }, { v: 14, top: 82 }, { v: 18, top: 68 },
  { v: 21, top: 50 }, { v: 27, top: 25 }, { v: 31, top: 10 }, { v: 40, top: 2 },
];
const GRADES = [
  { min: 45, name: '초음파 눈', line: '이 정도면 화면 속 먼지까지 구분하시겠어요.' },
  { min: 34, name: '매의 눈', line: '색 차이 3%도 잡아냅니다. 자랑하세요.' },
  { min: 27, name: '정상 이상', line: '상위권입니다. 색감 좋다는 말 들어도 됩니다.' },
  { min: 21, name: '평균', line: '쿠쿠쿠베 기준 정상 구간. 한 판 더 하면 붙습니다.' },
  { min: 15, name: '조금 흐림', line: '화면 밝기를 올리고 다시 하면 3~4단계는 더 갑니다.' },
  { min: 0, name: '안과 가세요', line: '조명 탓일 수 있지만… 한 번 더 해 보시죠.' },
];
const GAME_MS = 60000;
const PENALTY_MS = 3000;

const st = {
  stage: 'intro', name: '나',
  phase: 'idle', level: 0, score: 0, misses: 0,
  left: GAME_MS, startedAt: 0, rafId: 0,
  answer: -1, minDiff: 99, ch: null, verdict: null, top: null, grade: null,
};
const params = new URLSearchParams(location.search);

function sync() {
  window.__color = {
    stage: st.stage,
    phase: st.phase,
    level: st.level,
    score: st.score,
    misses: st.misses,
    left: st.left,
    answer: st.answer,
    minDiff: st.minDiff,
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

function gradeOf(score) {
  return GRADES.find((g) => score >= g.min) || GRADES[GRADES.length - 1];
}

/* 색 생성: 밝기 차이(lightness %)를 단계마다 12%씩 줄인다 */
function levelDiff(level) {
  return Math.max(1.4, 17 * Math.pow(0.88, level - 1));
}
function gridSize(level) {
  return Math.min(8, 2 + Math.floor((level - 1) / 2));
}

function makeColors(level) {
  const size = gridSize(level);
  const diff = levelDiff(level);
  const h = Math.floor(Math.random() * 360);
  const s = 42 + Math.random() * 34;
  const l = 44 + Math.random() * 16;
  const base = `hsl(${h} ${s.toFixed(1)}% ${l.toFixed(1)}%)`;
  const dir = Math.random() < 0.5 ? -1 : 1;
  const odd = `hsl(${((h + dir * diff * A(h)) % 360 + 360) % 360} ${s.toFixed(1)}% ${(l + dir * diff).toFixed(2)}%)`;
  return { size, diff, base, odd };
}
function A(hue) {
  return hue > 300 || hue < 60 ? 0.4 : 0.9;
}

function renderBoard() {
  const { size, base, odd } = makeColors(st.level);
  const total = size * size;
  const answer = Math.floor(Math.random() * total);
  st.answer = answer;
  const grid = $('#colorGrid');
  grid.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
  grid.innerHTML = Array.from({ length: total })
    .map((_, i) => `<button class="colorgrid__tile" type="button" data-i="${i}" style="background:${i === answer ? odd : base}" aria-label="타일 ${i + 1}"></button>`)
    .join('');
  grid.querySelectorAll('.colorgrid__tile').forEach((el) => {
    el.addEventListener('click', () => tap(Number(el.dataset.i), el));
  });
  sync();
}

function tick() {
  st.left = Math.max(0, GAME_MS - (performance.now() - st.startedAt));
  const sec = (st.left / 1000).toFixed(1);
  const timeEl = $('#timeValue');
  if (timeEl) timeEl.innerHTML = `${sec}<small>초</small>`;
  if (st.left <= 0) {
    finish(true);
    return;
  }
  st.rafId = requestAnimationFrame(tick);
}

function tap(i, el) {
  if (st.phase !== 'play') return;
  if (i === st.answer) {
    st.score += 1;
    st.minDiff = Math.min(st.minDiff, levelDiff(st.level));
    $('#scoreValue').innerHTML = `${st.score}<small>단계</small>`;
    st.level += 1;
    renderBoard();
  } else {
    st.misses += 1;
    st.left = Math.max(0, st.left - PENALTY_MS);
    $('#missValue').textContent = String(st.misses);
    el.classList.add('is-wrong');
    setTimeout(() => el.classList.remove('is-wrong'), 220);
    if (st.left <= 0) finish(true);
  }
  sync();
}

function finish(byTime) {
  if (st.phase !== 'play') return;
  st.phase = 'ended';
  cancelAnimationFrame(st.rafId);
  st.left = Math.max(0, st.left);
  const score = st.score;
  const top = topPercent(TABLE, score);
  const grade = gradeOf(score);
  st.top = top;
  st.grade = grade;
  const eyeAge = Math.max(16, Math.min(79, Math.round(86 - score * 1.7)));
  saveBest('color', { score, label: `${score}단계`, sub: `${grade.name} · 눈 나이 ${eyeAge}세` });

  $('#finalScore').innerHTML = `${score}<small>단계</small>`;
  $('#finalGrade').textContent = `${grade.name} · ${topText(top)}`;
  $('#finalLine').textContent = `${grade.line}${byTime ? '' : ' (남은 시간을 남겨 두고 마쳤습니다)'}`;
  $('#eyeAge').innerHTML = `${eyeAge}<small>세</small>`;
  $('#minDiff').textContent = st.minDiff === 99 ? '-' : `${st.minDiff.toFixed(1)}%`;
  $('#finalMiss').textContent = String(st.misses);

  st.verdict = st.ch ? judge(score, st.ch.s, { lowerBetter: false, unit: '단계' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  sync();
  show('resultView');

  saveRecent({
    app: 'color',
    title: `색감 ${score}단계`,
    sub: `${grade.name} · 눈 나이 ${eyeAge}세`,
    url: challengeLink(),
  });
  buildCard(eyeAge);
}

function challengeLink() {
  return makeChallengeUrl('/color/', {
    k: 'color', n: st.name, s: st.score, l: `${st.score}단계`, p: st.top,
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 ${st.ch.s}단계</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.score}단계 vs ${st.ch.n}님 ${st.ch.s}단계</span>
    <span class="verdict__sub">${st.verdict.diffText}</span>`;
}

async function buildCard(eyeAge) {
  try {
    await makeResultCard({
      app: 'color',
      emoji: '🎨',
      accent: '#FF6BD6',
      title: '절대 색감 테스트 · 60초',
      valueText: `${st.score}단계`,
      caption: `눈 나이 ${eyeAge}세 · 실수 ${st.misses}회 · 최소 색차 ${st.minDiff === 99 ? '-' : `${st.minDiff.toFixed(1)}%`}`,
      top: st.top,
      grade: st.grade.name,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch ? [{ k: '나', v: `${st.score}단계`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}단계` }] : null,
      line: st.grade.line,
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

function start() {
  st.name = readName($('#playerName'), st.ch ? '도전자' : '나');
  st.level = 1;
  st.score = 0;
  st.misses = 0;
  st.minDiff = 99;
  st.left = GAME_MS;
  st.phase = 'play';
  st.verdict = null;
  st.top = null;
  st.stage = 'play';
  show('playView');
  $('#scoreValue').innerHTML = '0<small>단계</small>';
  $('#missValue').textContent = '0';
  renderBoard();
  st.startedAt = performance.now();
  cancelAnimationFrame(st.rafId);
  st.rafId = requestAnimationFrame(tick);
  st.phase = 'play';
  sync();
}

/* ---------------- 이벤트 ---------------- */
$('#startBtn').addEventListener('click', start);
$('#retryBtn').addEventListener('click', () => {
  st.verdict = null;
  start();
});
$('#finishBtn').addEventListener('click', () => finish(false));

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'color' || !window.__card.ok) {
      await buildCard(Math.max(16, Math.min(79, Math.round(86 - st.score * 1.7))));
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `색감-${st.score}단계.png`;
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

$('#colorGrid').addEventListener('contextmenu', (e) => e.preventDefault());

function boot() {
  st.ch = readChallenge(params, 'color');
  if (st.ch) {
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}단계`,
      metricLabel: '색감 단계',
      sub: `60초 색감 배틀 · ${st.ch.n}님 단계를 넘으면 WIN`,
    });
  }
  st.left = GAME_MS;
  sync();
  window.__colorReady = true;
}
boot();
