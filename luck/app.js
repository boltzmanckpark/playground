import {
  $, $$, loadApp, toast, copyText, saveRecent, saveBest, getBest,
} from '../assets/js/core.js';
import {
  topText, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('luck');
document.title = '광기 운빨 연승전 · 가위바위보 연승 도전 | 바이럴 놀이터';

const HANDS = [
  { emoji: '✌️', name: '가위' },
  { emoji: '✊', name: '바위' },
  { emoji: '🖐️', name: '보' },
];
const HALL_KEY = 'vp:luck:hall:v1';

const st = {
  stage: 'intro', name: '나', phase: 'idle',
  streak: 0, rounds: 0, history: [],
  opponent: 0, last: null,
  top: null, grade: null, ch: null, verdict: null,
  finalStreak: 0, cashed: false,
};
const params = new URLSearchParams(location.search);
let revealTimer = null;

function sync() {
  window.__luck = {
    stage: st.stage, phase: st.phase, streak: st.streak, rounds: st.rounds,
    opponent: st.opponent, last: st.last, history: st.history.slice(),
    top: st.top, grade: st.grade ? st.grade.name : null,
    challenge: st.ch, verdict: st.verdict ? st.verdict.result : null,
    finalStreak: st.finalStreak, name: st.name,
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

const probText = (n) => `1/${Math.pow(2, n).toLocaleString('ko-KR')}`;
const topOf = (n) => Math.max(0.1, Math.round((100 / Math.pow(2, n)) * 10) / 10);
function gradeOf(n) {
  if (n >= 10) return { name: '운명의 아이', line: '0.1%의 세계. 오늘 로또 한 장 사세요. 진심으로.' };
  if (n >= 7) return { name: '운빨 전설', line: '1%의 운. 이 기록은 어디 가서 자랑해도 됩니다.' };
  if (n >= 6) return { name: '운빨 상위권', line: '상위 1.6% 수준. 이 정도면 단톡방이 조용해집니다.' };
  if (n >= 5) return { name: '운빨 좋음', line: '5연승이면 확률 1/32. 진짜로 운이 붙은 날입니다.' };
  if (n >= 4) return { name: '4연승 돌파', line: '1/16을 뚫었습니다. 한 판만 더 가 볼까요?' };
  if (n >= 3) return { name: '3연승 돌파', line: '상위 12% 구간에 들어왔습니다. 여기서 정산해도 좋아요.' };
  if (n === 2) return { name: '조금 운 있음', line: '2연승. 다음 판에 3연승 노려 보세요.' };
  if (n === 1) return { name: '시작이 반', line: '1연승 기록. 한 판만 더 붙이면 달라집니다.' };
  return { name: '운빨 바닥', line: '오늘은 운이 휴가 중입니다. 내일 다시.' };
}

/* ---------------- 명예의 전당 ---------------- */
function readHall() {
  try {
    const list = JSON.parse(localStorage.getItem(HALL_KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}
function writeHall(list) {
  try {
    localStorage.setItem(HALL_KEY, JSON.stringify(list.slice(0, 5)));
  } catch (e) {
    /* noop */
  }
}
function addHall(name, streak) {
  if (!streak) return readHall();
  const list = readHall().filter((it) => !(it.n === name && it.s === streak));
  list.push({ n: name, s: streak, at: Date.now() });
  list.sort((a, b) => b.s - a.s || b.at - a.at);
  writeHall(list);
  return list.slice(0, 5);
}
function renderHall(el) {
  if (!el) return;
  const list = readHall();
  if (!list.length) {
    el.innerHTML = '<li class="hall__row"><span class="hall__rank">—</span><span class="hall__name">아직 기록이 없습니다</span><span class="hall__score">0연승</span></li>';
    return;
  }
  el.innerHTML = list
    .map((it, i) => `<li class="hall__row"><span class="hall__rank">${i === 0 ? '👑' : i + 1}</span><span class="hall__name">${esc(it.n)}</span><span class="hall__score">${it.s}연승</span></li>`)
    .join('');
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------------- 플레이 ---------------- */
function newRound() {
  st.phase = 'pick';
  st.opponent = Math.floor(Math.random() * 3);
  st.last = null;
  sync();
  $('#luckLabel').textContent = '당신의 선택';
  $('#myHand').textContent = '❔';
  $('#oppHand').textContent = '❔';
  $('#roundResult').textContent = '한 판 이기면 연승 +1';
  $('#roundResult').style.color = '';
  $$('#rpsRow .rps__btn').forEach((b) => { b.disabled = false; });
  renderStats();
}

function renderStats() {
  $('#streakValue').innerHTML = `${st.streak}<small>연승</small>`;
  $('#probValue').textContent = `${probText(st.streak)} · ${topText(topOf(st.streak))}`;
  $('#playHistory').innerHTML = st.history
    .slice()
    .reverse()
    .slice(0, 6)
    .map((h) => `<li class="${h.win ? 'is-best' : ''}"><span>${h.my} vs ${h.opp}</span><b>${h.win ? '승' : h.draw ? '무' : '패'}</b></li>`)
    .join('');
}

function pick(move) {
  if (st.phase !== 'pick') return;
  st.phase = 'reveal';
  sync();
  $$('#rpsRow .rps__btn').forEach((b) => { b.disabled = true; });
  clearTimeout(revealTimer);

  const opp = st.opponent;
  const win = (move - opp + 3) % 3 === 1;
  const draw = move === opp;
  const me = HANDS[move];
  const you = HANDS[opp];

  $('#luckLabel').textContent = '두구두구…';
  $('#myHand').textContent = me.emoji;
  $('#oppHand').textContent = '❔';

  revealTimer = setTimeout(() => {
    $('#oppHand').textContent = you.emoji;
    st.rounds += 1;
    st.last = { me: move, opp, win, draw };
    st.history.push({ my: me.name, opp: you.name, win, draw });

    if (win) {
      st.streak += 1;
      st.phase = 'pick';
      $('#luckLabel').textContent = `${st.streak}연승!`;
      $('#roundResult').textContent = `이겼습니다 · 확률 ${probText(st.streak)} (${topText(topOf(st.streak))}) — 한 판 더?`;
      $('#roundResult').style.color = '#6ef3b6';
      $$('#rpsRow .rps__btn').forEach((b) => { b.disabled = false; });
      sync();
      renderStats();
      setTimeout(() => {
        if (st.stage === 'play' && st.phase === 'pick') newRoundKeepStreak();
      }, 900);
    } else if (draw) {
      st.phase = 'pick';
      $('#luckLabel').textContent = '무승부';
      $('#roundResult').textContent = '비겼습니다 — 연승은 그대로, 다시!';
      $('#roundResult').style.color = '#ffc542';
      $$('#rpsRow .rps__btn').forEach((b) => { b.disabled = false; });
      sync();
      renderStats();
      setTimeout(() => {
        if (st.stage === 'play' && st.phase === 'pick') newRoundKeepStreak();
      }, 800);
    } else {
      st.phase = 'ended';
      $('#luckLabel').textContent = '끝';
      $('#roundResult').textContent = `${you.name}에게 졌습니다 · 연승 ${st.streak}에서 종료`;
      $('#roundResult').style.color = '#ff8098';
      renderStats();
      sync();
      setTimeout(() => {
        if (st.stage === 'play') finish(false);
      }, 1100);
    }
  }, 520);
}

function newRoundKeepStreak() {
  st.phase = 'pick';
  st.opponent = Math.floor(Math.random() * 3);
  sync();
  $('#luckLabel').textContent = '당신의 선택';
  $('#myHand').textContent = '❔';
  $('#oppHand').textContent = '❔';
  $('#roundResult').textContent = '한 판 이기면 연승 +1';
  $('#roundResult').style.color = '';
  $$('#rpsRow .rps__btn').forEach((b) => { b.disabled = false; });
  renderStats();
}

/* ---------------- 결과 ---------------- */
function finish(cashed) {
  st.cashed = cashed;
  st.finalStreak = st.streak;
  const grade = gradeOf(st.streak);
  st.grade = grade;
  st.top = topOf(st.streak);
  saveBest('luck', { score: st.streak, label: `${st.streak}연승`, sub: `${probText(st.streak)} · ${topText(st.top)}` });
  const hall = addHall(st.name, st.streak);

  $('#finalStreak').innerHTML = `${st.streak}<small>연승</small>`;
  $('#gradeValue').textContent = `${grade.name} · ${topText(st.top)}`;
  $('#topLine').textContent = `${cashed ? '여기서 정산했습니다' : '한 번의 패배로 종료'} — ${grade.line}`;
  $('#finalProb').textContent = probText(st.streak);
  $('#finalRounds').textContent = `${st.rounds}판`;

  st.verdict = st.ch ? judge(st.streak, st.ch.s, { lowerBetter: false, unit: '연승' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  sync();
  renderHall($('#resultHall'));
  show('resultView');
  saveRecent({
    app: 'luck',
    title: `운빨 ${st.streak}연승`,
    sub: `${probText(st.streak)} · ${topText(st.top)}`,
    url: challengeLink(),
  });
  buildCard(grade, hall);
}

function challengeLink() {
  return makeChallengeUrl('/luck/', {
    k: 'luck', n: st.name, s: st.finalStreak, l: `${st.finalStreak}연승`, p: st.top,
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 ${st.ch.s}연승</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.finalStreak}연승 vs ${st.ch.n}님 ${st.ch.s}연승</span>
    <span class="verdict__sub">${st.verdict.diffText}</span>`;
}

async function buildCard(grade) {
  try {
    await makeResultCard({
      app: 'luck',
      emoji: '🍀',
      accent: '#FFC542',
      title: '광기 운빨 연승전',
      valueText: `${st.finalStreak}연승`,
      caption: `성공 확률 ${probText(st.finalStreak)} · ${st.rounds}판 도전`,
      top: st.top,
      grade: grade.name,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch
        ? [{ k: '나', v: `${st.finalStreak}연승`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}연승` }]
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
  st.streak = 0;
  st.rounds = 0;
  st.history = [];
  st.verdict = null;
  st.top = null;
  show('playView');
  newRound();
});

$$('#rpsRow .rps__btn').forEach((btn) => {
  btn.addEventListener('click', () => pick(Number(btn.dataset.move)));
});

$('#cashBtn').addEventListener('click', () => {
  if (st.phase === 'ended') return;
  if (!st.streak) {
    toast('아직 0연승이에요. 한 판만 이기고 정산하세요', 'warn');
    return;
  }
  st.phase = 'ended';
  finish(true);
});

$('#retryBtn').addEventListener('click', () => {
  st.streak = 0;
  st.rounds = 0;
  st.history = [];
  st.verdict = null;
  st.top = null;
  show('playView');
  newRound();
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'luck' || !window.__card.ok) {
      await buildCard(gradeOf(st.finalStreak));
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `운빨-${st.finalStreak}연승.png`;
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
  st.ch = readChallenge(params, 'luck');
  if (st.ch) {
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}연승`,
      metricLabel: '최고 연승',
      sub: `운빨 배틀 · ${st.ch.n}님 연승을 넘으면 WIN`,
    });
  }
  renderHall($('#introHall'));
  const best = getBest('luck');
  if (best) {
    $('#startBtn').textContent = `🍀 연승 도전 시작 (내 최고 ${best.label})`;
  }
  sync();
  window.__luckReady = true;
}
boot();
