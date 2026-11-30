import {
  $, $$, loadApp, toast, copyText, saveRecent, saveBest, b64e, b64d, absoluteUrl,
} from '../assets/js/core.js';
import {
  topText, topPercent, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('balance');
document.title = '극한 밸런스 게임 · 10문항 성향 & 일치율 | 바이럴 놀이터';

/* 매콤한 10문항 — A=0, B=1 */
const QS = [
  { q: '연인 말고 남사친·여사친과 단둘이 밥 먹기?', a: '가능, 친구는 친구', b: '절대 불가, 선 넘는 거', tag: '경계선' },
  { q: '연인 휴대폰 비밀번호, 서로 알아도 되나?', a: '서로 다 안다', b: '사생활은 비밀로', tag: '프라이버시' },
  { q: '결혼 전 동거?', a: '찬성, 필수 코스', b: '반대, 결혼 후에', tag: '속도' },
  { q: '데이트 비용은?', a: '더 버는 쪽이 더 낸다', b: '무조건 1/N로 정확히', tag: '돈' },
  { q: '싸운 다음 날 첫 연락은?', a: '내가 먼저 한다', b: '무조건 상대가 먼저', tag: '자존심' },
  { q: '연락 없이 하루 종일?', a: '각자 시간 존중, OK', b: '어디서 뭘 하는지는 알아야', tag: '밀착도' },
  { q: 'SNS에 연인 공개?', a: '올리는 게 기본 예의', b: '안 올리는 게 편하다', tag: '표현' },
  { q: '기념일 준비는?', a: '한 달 전부터 준비', b: '그날만 챙기면 충분', tag: '정성' },
  { q: '연인 친구들 모임?', a: '같이 가는 게 자연스럽다', b: '각자 친구는 각자', tag: '경계' },
  { q: '이별 후 쿨하게 친구 가능?', a: '친구 가능', b: '연락 끊는 게 맞다', tag: '미련' },
];
const TABLE = [
  { v: 0, top: 99 }, { v: 20, top: 90 }, { v: 40, top: 72 }, { v: 50, top: 55 },
  { v: 60, top: 40 }, { v: 70, top: 28 }, { v: 80, top: 15 }, { v: 90, top: 6 }, { v: 100, top: 2 },
];
const TENDENCY = {
  '00': { name: '직진 로맨티스트', line: '표현하고 밀착하는 쪽. 상대도 같은 온도면 최고의 궁합입니다.' },
  '01': { name: '표현형 자유주의자', line: '마음은 뜨거운데 혼자만의 방도 필요합니다. 말로 설명하면 오해가 줄어요.' },
  '10': { name: '쿨한 현실주의자', line: '관계는 가볍게, 규칙은 확실하게. 선명한 사람이 좋습니다.' },
  '11': { name: '무심한 독립주의자', line: '각자 인생이 확실한 타입. 가까운 사람에게만 마음을 엽니다.' },
};

const params = new URLSearchParams(location.search);
const st = {
  stage: 'intro',
  role: 'A', // A = 먼저 답한 사람, B = 초대받은 사람
  name: '나',
  owner: null, // { n, a }
  answers: [],
  idx: 0,
  match: null, same: 0,
  tendency: null,
  ch: null, verdict: null,
  lastUrl: '',
};
let resultOwner = null;

function sync() {
  window.__balance = {
    stage: st.stage, role: st.role, name: st.name,
    owner: st.owner ? { n: st.owner.n, a: st.owner.a.slice() } : null,
    answers: st.answers.slice(), idx: st.idx,
    match: st.match, same: st.same,
    tendency: st.tendency ? st.tendency.name : null,
    challenge: st.ch,
    verdict: st.verdict ? st.verdict.result : null,
    inviteUrl: st.lastUrl,
  };
  window.__stage = st.stage;
}

function show(view) {
  ['introView', 'quizView', 'inviteView', 'resultView'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== view);
  });
  st.stage = { introView: 'intro', quizView: 'quiz', inviteView: 'invite', resultView: 'result' }[view];
  sync();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function tendencyOf(answers) {
  const first = answers.slice(0, 5).reduce((s, v) => s + (v ? 1 : 0), 0);
  const second = answers.slice(5).reduce((s, v) => s + (v ? 1 : 0), 0);
  const key = `${first >= 3 ? 1 : 0}${second >= 3 ? 1 : 0}`;
  return { key, ...TENDENCY[key], first, second };
}

/* ---------------- 문항 ---------------- */
function startQuiz(role, name) {
  st.role = role;
  st.name = name;
  st.answers = [];
  st.idx = 0;
  $('#quizWho').textContent = role === 'A' ? `${name}의 선택` : `${st.owner ? st.owner.n : '친구'}님과 비교할 내 선택`;
  show('quizView');
  renderQuestion();
}

function renderQuestion() {
  const q = QS[st.idx];
  $('#qNo').textContent = `Q${st.idx + 1} · ${q.tag}`;
  $('#qText').textContent = q.q;
  $('#quizCount').textContent = `${st.idx + 1} / ${QS.length}`;
  const pct = Math.round(((st.idx + 1) / QS.length) * 100);
  $('#quizFill').style.width = `${pct}%`;
  $('#quizPct').textContent = `${pct}%`;
  $('#quizBack').classList.toggle('hidden', st.idx === 0);
  const picked = st.answers[st.idx];
  $('#qOpts').innerHTML = [
    ['A', q.a],
    ['B', q.b],
  ]
    .map(
      ([k, label], i) => `<button class="balance-opt ${picked === i ? 'is-on' : ''}" type="button" data-opt="${i}">
        <span class="balance-opt__key">${k}</span><span>${label}</span></button>`
    )
    .join('');
  $$('#qOpts .balance-opt').forEach((btn) => {
    btn.addEventListener('click', () => pick(Number(btn.dataset.opt)));
  });
  sync();
}

function pick(i) {
  st.answers[st.idx] = i;
  $$('#qOpts .balance-opt').forEach((btn) => btn.classList.toggle('is-on', Number(btn.dataset.opt) === i));
  if (st.idx < QS.length - 1) {
    setTimeout(() => {
      st.idx += 1;
      renderQuestion();
    }, 160);
  } else {
    setTimeout(finishQuiz, 220);
  }
}

function finishQuiz() {
  const answers = st.answers.slice();
  if (st.role === 'A') {
    const tend = tendencyOf(answers);
    const url = absoluteUrl('/balance/', { set: b64e({ n: st.name, a: answers }) });
    st.lastUrl = url;
    st.tendency = tend;
    st.match = null;
    $('#inviteUrl').value = url;
    $('#inviteTendency').textContent = `${tend.name} · ${tend.line}`;
    window.__balanceMe = { n: st.name, a: answers };
    fillShare($('#inviteUrl'), url);
    show('inviteView');
    const rec = makeChallengeUrl('/balance/', { k: 'balance', n: st.name, s: 0, l: '일치율 대기', p: null });
    void rec;
    return;
  }
  // B: 초대받은 사람 → 일치율 계산
  const owner = st.owner;
  const same = answers.reduce((s, v, i) => s + (Number(v) === Number(owner.a[i]) ? 1 : 0), 0);
  const match = Math.round((same / QS.length) * 100);
  st.match = match;
  st.same = same;
  st.tendency = tendencyOf(answers);
  resultOwner = owner;
  saveBest('balance', { score: match, label: `${match}% 일치`, sub: `${same}/10 같은 답` });
  renderResult(match, same, owner, answers, st.tendency);
}

function renderResult(match, same, owner, answers, tend) {
  const top = topPercent(TABLE, match);
  st.top = top;
  $('#resultLabel').textContent = `${owner.n}님과 나의 밸런스 일치율`;
  $('#matchValue').innerHTML = `${match}<small>%</small>`;
  $('#tendencyValue').textContent = `${tend.name} · ${topText(top)}`;
  $('#tendencyLine').textContent = `${tend.line}`;
  $('#sameValue').textContent = `${same} / 10`;
  $('#diffValue').textContent = `${10 - same} / 10`;
  $('#compareDesc').textContent = `${owner.n}님과 ${tend.name}. 다른 항목이 오히려 대화 소재입니다.`;
  $('#compareList').innerHTML = QS.map((q, i) => {
    const ok = Number(answers[i]) === Number(owner.a[i]);
    return `<li class="report__item ${ok ? 'is-ok' : ''}">
      <span class="report__q">${i + 1}. ${q.q} ${ok ? '✓ 일치' : '✗ 다름'}</span>
      <span class="report__a">${owner.n} <b>${Number(owner.a[i]) ? q.b : q.a}</b> · 나 <b>${Number(answers[i]) ? q.b : q.a}</b></span>
    </li>`;
  }).join('');

  st.verdict = st.ch ? judge(match, st.ch.s, { lowerBetter: false, unit: '%' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  show('resultView');
  saveRecent({
    app: 'balance',
    title: `${owner.n}님과 ${match}% 일치`,
    sub: `${tend.name} · ${same}/10`,
    url: challengeLink(),
  });
  buildCard(match, same, owner, tend);
}

function challengeLink() {
  // 같은 상대(시험지)로 다른 친구가 도전
  return makeChallengeUrl('/balance/', {
    k: 'balance', n: st.name, s: st.match, l: `${st.match}% 일치`, p: st.top,
    x: resultOwner ? b64e(resultOwner).slice(0, 900) : null,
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 ${st.ch.s}% 일치</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.match}% vs ${st.ch.n}님 ${st.ch.s}%</span>
    <span class="verdict__sub">${st.verdict.diffText} · 일치율이 높을수록 WIN</span>`;
}

async function buildCard(match, same, owner, tend) {
  try {
    await makeResultCard({
      app: 'balance',
      emoji: '⚖️',
      accent: '#C0F06B',
      title: '극한 밸런스 게임',
      valueText: `${match}%`,
      caption: `${owner.n}님과 10문항 중 ${same}개 일치`,
      top: st.top,
      grade: tend.name,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch
        ? [{ k: '나', v: `${match}%`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}%` }]
        : [{ k: '나', v: `${match}%`, me: true }, { k: `${owner.n}님`, v: '100% 기준' }],
      line: tend.line,
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

/* ---------------- 이벤트 ---------------- */
$('#startBtn').addEventListener('click', () => {
  const name = readName($('#playerName'), st.owner ? '응시자' : '나');
  startQuiz(st.owner ? 'B' : 'A', name);
});

$('#quizBack').addEventListener('click', () => {
  if (st.idx === 0) return;
  st.idx -= 1;
  renderQuestion();
});

$('#resultBtn').addEventListener('click', () => {
  const me = window.__balanceMe;
  if (!me) return;
  // 내 성향만 보고 싶을 때: 100% 일치로 자기 자신과 비교
  const tend = tendencyOf(me.a);
  st.match = 100;
  st.same = 10;
  st.tendency = tend;
  resultOwner = { n: me.n, a: me.a };
  renderResult(100, 10, { n: '나', a: me.a }, me.a, tend);
  $('#resultLabel').textContent = '내 밸런스 성향';
  $('#compareDesc').textContent = '내가 고른 10문항. 친구 링크를 보내면 진짜 일치율이 나옵니다.';
});

$('#remakeBtn').addEventListener('click', () => {
  history.replaceState(null, '', '/balance/');
  st.owner = null;
  st.ch = null;
  startQuiz('A', (window.__balanceMe && window.__balanceMe.n) || '나');
});

$('#retryBtn').addEventListener('click', () => {
  if (st.owner) startQuiz('B', st.name);
  else startQuiz('A', st.name);
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'balance' || !window.__card.ok) {
      await buildCard(st.match, st.same, resultOwner || { n: '친구' }, st.tendency || tendencyOf(st.answers));
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `밸런스-${st.match}퍼센트.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.__lastDownload = { filename: a.download, length: window.__cardUrl.length, at: Date.now() };
    toast('일치율 카드 PNG 저장을 시작했어요');
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyInvite() {
  const ok = await copyText($('#inviteUrl').value);
  toast(ok ? '초대 링크를 복사했어요!' : '복사가 막혔어요. 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyInvite').addEventListener('click', copyInvite);

async function copyChallenge() {
  const url = $('#challengeUrl').value || challengeLink();
  fillShare($('#challengeUrl'), url);
  const ok = await copyText(url);
  toast(ok ? '도전장 링크를 복사했어요!' : '복사가 막혔어요. 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyChallenge').addEventListener('click', copyChallenge);
$('#shareAgain').addEventListener('click', copyChallenge);

/* ---------------- 부팅 ---------------- */
function boot() {
  const setParam = params.get('set');
  st.ch = readChallenge(params, 'balance');

  if (setParam) {
    try {
      const parsed = b64d(setParam);
      if (parsed && parsed.a && parsed.a.length === QS.length) {
        st.owner = { n: String(parsed.n || '친구').slice(0, 10), a: parsed.a.map((v) => (Number(v) ? 1 : 0)) };
        st.role = 'B';
        $('#startBtn').textContent = '⚖️ 10문항 답하고 일치율 보기';
        $('.apphead h1').textContent = `${st.owner.n}님과 밸런스 맞추기`;
        $('.apphead p').textContent = `${st.owner.n}님이 10문항에 답했습니다. 당신이 답하면 두 사람의 일치율과 다른 항목이 나옵니다.`;
      }
    } catch (err) {
      console.warn('초대 링크 해석 실패', err);
    }
  }

  if (st.ch && st.ch.x) {
    try {
      const owner = b64d(st.ch.x);
      if (owner && owner.a && owner.a.length === QS.length) {
        st.owner = { n: String(owner.n || '친구').slice(0, 10), a: owner.a.map((v) => (Number(v) ? 1 : 0)) };
        st.role = 'B';
      }
    } catch (e) { /* noop */ }
  }

  if (st.ch) {
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}% 일치`,
      metricLabel: '친구 일치율',
      sub: `일치율 배틀 · ${st.ch.n}님보다 많이 맞히면 WIN`,
    });
  }

  sync();
  window.__balanceReady = true;
}
boot();
