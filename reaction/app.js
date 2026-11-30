import {
  $, $$, loadApp, toast, copyText, saveRecent, saveBest,
} from '../assets/js/core.js';
import {
  topPercent, topText, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('reaction');
document.title = '반응속도 챌린지 · 5라운드 평균 | 바이럴 놀이터';

/* Human Benchmark 공개 분포(중앙값 273ms) 기반 상위 % 표 */
const TABLE = [
  { v: 150, top: 1 }, { v: 178, top: 10 }, { v: 199, top: 25 }, { v: 230, top: 50 },
  { v: 264, top: 75 }, { v: 308, top: 90 }, { v: 380, top: 97 }, { v: 560, top: 99.5 },
];
const GRADES = [
  { max: 186, name: '신의 손가락', line: '상위 10%대. 이 속도면 총알도 피합니다.' },
  { max: 230, name: '번개손', line: '상위 절반 안. 게임할 때 팀이 좋아하는 반응속도입니다.' },
  { max: 264, name: '게이머', line: '평균 언저리. 컨디션 좋은 날이면 20ms는 줄어듭니다.' },
  { max: 308, name: '평균', line: '딱 평균 구간. 한 번 더 하면 분명 빨라집니다.' },
  { max: 380, name: '느긋한 영혼', line: '급할 것 없죠. 그래도 폰 말고 마우스로 하면 달라집니다.' },
  { max: 9999, name: '무념무상', line: '화면이 아니라 마음을 보고 계셨군요. 다시!' },
];
const TOTAL_ROUNDS = 5;

const st = {
  stage: 'intro', phase: 'idle', name: '나',
  rounds: [], fouls: 0, idx: 0,
  avg: null, top: null, grade: null,
  ch: null, verdict: null, goAt: 0, best: null,
};
const params = new URLSearchParams(location.search);
let timer = null;

function sync() {
  window.__reaction = {
    stage: st.stage,
    phase: st.phase,
    rounds: st.rounds.slice(),
    idx: st.idx,
    fouls: st.fouls,
    avg: st.avg,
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

function gradeOf(avg) {
  return GRADES.find((g) => avg <= g.max) || GRADES[GRADES.length - 1];
}

/* ---------------- 플레이 ---------------- */
function renderDots() {
  $('#roundDots').innerHTML = Array.from({ length: TOTAL_ROUNDS })
    .map((_, i) => {
      const r = st.rounds[i];
      const on = r !== undefined;
      return `<span class="rounds__dot ${on ? 'is-on' : ''}">${on ? r : i + 1}</span>`;
    })
    .join('');
  $('#playCount').textContent = `${Math.min(st.idx + 1, TOTAL_ROUNDS)} / ${TOTAL_ROUNDS}`;
  $('#playFill').style.width = `${(st.rounds.length / TOTAL_ROUNDS) * 100}%`;
  $('#foulNote').textContent = `부정출발 ${st.fouls}회`;
}

function arenaSet(mode, label, big, hint) {
  const arena = $('#arena');
  arena.classList.remove('is-go', 'is-wait', 'is-foul');
  if (mode) arena.classList.add(mode === 'go' ? 'is-go' : 'is-wait');
  $('#arenaLabel').textContent = label;
  $('#arenaBig').innerHTML = big;
  $('#arenaHint').textContent = hint;
}

function nextRound() {
  if (st.rounds.length >= TOTAL_ROUNDS) {
    finish();
    return;
  }
  st.idx = st.rounds.length;
  st.phase = 'wait';
  sync();
  renderDots();
  arenaSet('wait', '기다리세요', '···', '초록색이 되면 누르세요. 지금은 절대 누르지 마세요');
  const delay = 1200 + Math.random() * 2200;
  timer = setTimeout(() => {
    st.phase = 'go';
    st.goAt = performance.now();
    sync();
    arenaSet('go', '지금!', 'CLICK', '바로 누르세요!');
  }, delay);
}

function foul() {
  clearTimeout(timer);
  st.fouls += 1;
  st.phase = 'idle';
  sync();
  const arena = $('#arena');
  arena.classList.remove('is-wait', 'is-go');
  arena.classList.add('is-foul');
  $('#arenaLabel').textContent = '부정출발!';
  $('#arenaBig').textContent = '✋';
  $('#arenaHint').textContent = '초록색도 안 떴는데 누르셨네요. 이 라운드는 다시 합니다.';
  renderDots();
  toast('부정출발! 이번 라운드는 무효예요', 'warn');
  setTimeout(() => {
    if (st.stage === 'play') nextRound();
  }, 900);
}

function tap() {
  if (st.stage !== 'play') return;
  if (st.phase === 'wait') {
    foul();
    return;
  }
  if (st.phase !== 'go') return;
  const ms = Math.round(performance.now() - st.goAt);
  st.rounds.push(ms);
  st.phase = 'idle';
  sync();
  arenaSet(null, `라운드 ${st.rounds.length}`, `${ms}<span class="arena__unit">ms</span>`, '잠시 후 다음 라운드');
  renderDots();
  setTimeout(() => {
    if (st.stage === 'play') nextRound();
  }, 750);
}

/* ---------------- 결과 ---------------- */
function finish() {
  const avg = Math.round(st.rounds.reduce((a, b) => a + b, 0) / st.rounds.length);
  const top = topPercent(TABLE, avg);
  const grade = gradeOf(avg);
  st.avg = avg;
  st.top = top;
  st.grade = grade;
  st.best = saveBest('reaction', { score: avg, label: `${avg}ms`, sub: topText(top) });

  const best = Math.min(...st.rounds);
  const worst = Math.max(...st.rounds);
  $('#avgValue').innerHTML = `${avg}<small>ms</small>`;
  $('#gradeValue').textContent = `${grade.name} · ${topText(top)}`;
  $('#topLine').textContent = `5라운드 평균 ${avg}ms — ${grade.line}`;
  $('#bestMs').textContent = `${best}ms`;
  $('#worstMs').textContent = `${worst}ms`;
  $('#foulsValue').textContent = `${st.fouls}회`;
  $('#roundList').innerHTML = st.rounds
    .map((ms, i) => `<li class="${ms === best ? 'is-best' : ''}"><span>라운드 ${i + 1}</span><b>${ms}ms</b></li>`)
    .join('');

  st.verdict = st.ch ? judge(avg, st.ch.s, { lowerBetter: true, unit: 'ms' }) : null;
  renderVerdict();
  updateShare();
  sync();
  show('resultView');

  saveRecent({
    app: 'reaction',
    title: `반응속도 ${avg}ms`,
    sub: `${grade.name} · ${topText(top)}`,
    url: challengeLink(),
  });
  buildCard();
}

function challengeLink() {
  return makeChallengeUrl('/reaction/', {
    k: 'reaction', n: st.name, s: st.avg, l: `${st.avg}ms`, p: st.top,
  });
}

function updateShare() {
  fillShare($('#challengeUrl'), challengeLink());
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span>
      <span class="verdict__diff">${st.ch.n}님 기록 ${st.ch.s}ms</span>
      <span class="verdict__sub">아직 결과가 없습니다</span>`;
    return;
  }
  const cls = st.verdict.result;
  box.className = `verdict verdict--${cls}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.avg}ms vs ${st.ch.n}님 ${st.ch.s}ms</span>
    <span class="verdict__sub">${st.verdict.diffText}</span>`;
}

async function buildCard() {
  try {
    await makeResultCard({
      app: 'reaction',
      emoji: '⚡',
      accent: '#6CC8FF',
      title: '반응속도 챌린지 · 5라운드 평균',
      valueText: `${st.avg}ms`,
      caption: `최고 ${Math.min(...st.rounds)}ms · 최저 ${Math.max(...st.rounds)}ms · 부정출발 ${st.fouls}회`,
      top: st.top,
      grade: `${st.grade.name}${st.best && st.best.isNew ? ' · 내 최고 기록 갱신!' : ''}`,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch ? [{ k: '나', v: `${st.avg}ms`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}ms` }] : null,
      line: st.grade.line,
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

/* ---------------- 이벤트 ---------------- */
$('#startBtn').addEventListener('click', () => {
  st.name = readName($('#playerName'), st.ch ? '도전자' : '나');
  st.rounds = [];
  st.fouls = 0;
  st.avg = null;
  st.verdict = null;
  show('playView');
  nextRound();
});

$('#arena').addEventListener('click', tap);
$('#arena').addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    tap();
  }
});

$('#retryBtn').addEventListener('click', () => {
  st.rounds = [];
  st.fouls = 0;
  st.avg = null;
  st.verdict = null;
  show('playView');
  nextRound();
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'reaction' || !window.__card.ok) {
      await buildCard();
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `반응속도-${st.avg}ms.png`;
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
  toast(ok ? '도전장 링크를 복사했어요. 단톡방에 붙여넣으세요!' : '복사가 막혔어요. 링크를 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyChallenge').addEventListener('click', copyChallenge);
$('#shareAgain').addEventListener('click', copyChallenge);

/* ---------------- 부팅 ---------------- */
function boot() {
  st.ch = readChallenge(params, 'reaction');
  if (st.ch) {
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}ms`,
      metricLabel: '평균 반응속도',
      sub: `5라운드 평균 배틀 · ${st.ch.n}님보다 빠르면 WIN`,
    });
  }
  sync();
  window.__reactionReady = true;
}
boot();
