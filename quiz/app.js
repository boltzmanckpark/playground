import {
  $, $$, loadApp, toast, copyText, saveRecent, saveBest, b64e, b64d, absoluteUrl,
} from '../assets/js/core.js';
import {
  topText, topPercent, makeChallengeUrl, readChallenge, renderChallengeBanner,
  judge, makeResultCard, readName, fillShare,
} from '../assets/js/battle.js';

loadApp('quiz');
document.title = '나를 맞춰봐! 찐친 모의고사 · 8문항 채점 | 바이럴 놀이터';

/* 나에 대한 8문항 — 친구가 맞혀야 하는 정답 */
const QS = [
  {
    q: '내가 스트레스 받을 때 가장 먼저 하는 건?',
    opts: ['일단 눕는다', '누군가에게 전화한다', '배달 음식을 시킨다', '게임·영상으로 도망'],
    jab: '스트레스 대처법은 사람마다 너무 달라서, 이걸 틀리면 아직 서로를 덜 본 거예요.',
  },
  {
    q: '내가 진짜 못 참는 건?',
    opts: ['입에 잔소리', '단 음식', '약속 시간 어기는 사람', '줄 서는 것'],
    jab: '이건 취향이 아니라 신경에 가까워서, 가까운 사람만 압니다.',
  },
  {
    q: '내 아침 루틴은?',
    opts: ['알람 5번 끄고 겨우 일어남', '한 번에 벌떡', '누워서 폰부터', '아침은 건너뜀'],
    jab: '아침은 거의 반쯤 무의식이라, 같이 자 본 사람만 맞힙니다.',
  },
  {
    q: '내가 좋아하는 주말 데이트는?',
    opts: ['맛집 투어', '집에서 영화+배달', '카페에서 수다', '걷기·산책'],
    jab: '좋아하는 데이트를 모르면 다음 주말 계획도 못 짜죠.',
  },
  {
    q: '내가 제일 싫어하는 말투는?',
    opts: ['“그니까 내가 말했잖아”', '“왜 그걸 몰라”', '“다 너 잘되라고”', '“아무거나”'],
    jab: '이건 한 번만 들으면 기억에 남는 종류의 이야기입니다.',
  },
  {
    q: '내 지갑에서 돈이 가장 많이 나가는 곳은?',
    opts: ['배달·카페', '옷·뷰티', '게임·구독', '모임·술'],
    jab: '돈이 향하는 곳에 마음이 있다는데, 이걸 틀리면 서운합니다.',
  },
  {
    q: '내가 제일 좋아하는 여행 스타일은?',
    opts: ['계획 빡빡하게', '즉흥 발길대로', '호캉스', '맛집 원정'],
    jab: '여행 스타일이 다르면 같이 떠나는 순간 갈등이 시작됩니다.',
  },
  {
    q: '내 최애 취미는?',
    opts: ['운동', '독서', '게임', '드라마 정주행'],
    jab: '취미는 제일 자주 얘기하는 주제인데도 의외로 다들 틀립니다.',
  },
];
const PERFECT = ['찐친 인증', '베스트 프렌드', '친한 친구', '동창회 지인', '같이 밥은 먹는 사이', '카톡만 하는 사이', '팔로우 관계', '남인가?', '누구세요?'];
const TABLE = [
  { v: 0, top: 99 }, { v: 13, top: 95 }, { v: 25, top: 88 }, { v: 38, top: 75 },
  { v: 50, top: 58 }, { v: 63, top: 40 }, { v: 75, top: 25 }, { v: 88, top: 10 }, { v: 100, top: 3 },
];
const VIRTUAL_NAMES = ['민지', '지훈', '서연', '도윤', '하늘', '준서', '예린', '태오'];

const params = new URLSearchParams(location.search);
const st = {
  stage: 'intro',
  role: 'A', // A = 출제자, B = 응시자
  exam: null, // { n, a:[...] }
  name: '나',
  answers: [],
  idx: 0,
  score: 0, correct: 0, top: null, grade: '',
  ch: null, verdict: null,
  virtual: false,
  lastUrl: '',
};
let resultExam = null;

function sync() {
  window.__quiz = {
    stage: st.stage,
    role: st.role,
    name: st.name,
    exam: st.exam ? { n: st.exam.n, a: st.exam.a.slice() } : null,
    answers: st.answers.slice(),
    idx: st.idx,
    score: st.score,
    correct: st.correct,
    top: st.top,
    grade: st.grade,
    virtual: st.virtual,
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

function gradeOf(correct) {
  return PERFECT[Math.max(0, Math.min(8, 8 - correct))];
}

/* ---------------- 문항 ---------------- */
function startQuiz(role, name, exam) {
  st.role = role;
  st.name = name;
  st.exam = exam || null;
  st.answers = [];
  st.idx = 0;
  st.virtual = false;
  $('#quizWho').textContent = role === 'A' ? `${name}의 정답 고르기` : `${exam ? exam.n : '친구'}님 문제 풀기`;
  $('#quizHint').textContent = role === 'A'
    ? '이건 “나”의 정답입니다. 솔직하게 고르세요.'
    : `당신이 아는 ${exam ? exam.n : '친구'}를 떠올리며 고르세요.`;
  show('quizView');
  renderQuestion();
}

function renderQuestion() {
  const q = QS[st.idx];
  $('#qNo').textContent = `Q${st.idx + 1}`;
  $('#qText').textContent = q.q;
  $('#quizCount').textContent = `${st.idx + 1} / ${QS.length}`;
  const pct = Math.round(((st.idx + 1) / QS.length) * 100);
  $('#quizFill').style.width = `${pct}%`;
  $('#quizPct').textContent = `${pct}%`;
  $('#quizBack').classList.toggle('hidden', st.idx === 0);

  const picked = st.answers[st.idx];
  $('#qOpts').innerHTML = q.opts
    .map((opt, i) => `<button class="exam__opt ${picked === i ? 'is-on' : ''}" type="button" data-opt="${i}">
        <b style="color:var(--accent);margin-right:6px">${'ABCD'[i]}</b>${opt}
      </button>`)
    .join('');
  $$('#qOpts .exam__opt').forEach((btn) => {
    btn.addEventListener('click', () => pick(Number(btn.dataset.opt)));
  });
  sync();
}

function pick(i) {
  st.answers[st.idx] = i;
  $$('#qOpts .exam__opt').forEach((btn) => btn.classList.toggle('is-on', Number(btn.dataset.opt) === i));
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
  if (st.role === 'A') {
    const exam = { n: st.name, a: st.answers.slice() };
    const url = absoluteUrl('/quiz/', { quiz: b64e(exam) });
    st.lastUrl = url;
    $('#inviteUrl').value = url;
    $('#inviteName').textContent = `${exam.n}님의 모의고사 · 8문항`;
    window.__quizExam = exam;
    fillShare($('#inviteUrl'), url);
    show('inviteView');
    return;
  }
  gradeIt(st.answers);
}

/* ---------------- 채점 ---------------- */
function gradeIt(mine) {
  const exam = st.exam;
  const rows = QS.map((q, i) => {
    const ok = Number(mine[i]) === Number(exam.a[i]);
    return { q, i, ok, mine: q.opts[Number(mine[i])], real: q.opts[Number(exam.a[i])] };
  });
  const correct = rows.filter((r) => r.ok).length;
  const score = Math.round((correct / QS.length) * 100);
  const top = topPercent(TABLE, score);
  const grade = gradeOf(correct);
  resultExam = exam;

  st.score = score;
  st.correct = correct;
  st.top = top;
  st.grade = grade;
  st.answers = mine.slice();
  saveBest('quiz', { score, label: `${score}점`, sub: `${grade} · ${topText(top)}` });

  $('#scoreLabel').textContent = `${exam.n}님을 얼마나 알고 있나`;
  $('#scoreValue').innerHTML = `${score}<small>점</small>`;
  $('#gradeValue').textContent = `${grade} · ${topText(top)}`;
  $('#scoreLine').textContent = `${QS.length}문항 중 ${correct}문항 정답 — ${exam.n}님과 당신의 진짜 거리`;
  $('#correctValue').textContent = `${correct} / ${QS.length}`;
  $('#wrongValue').textContent = String(QS.length - correct);
  $('#reportDesc').textContent = `정답 ${correct}개 · 오답 ${QS.length - correct}개. 오답만 읽어도 ${exam.n}님이 보입니다.`;
  $('#reportList').innerHTML = rows
    .map((r) => `
      <li class="report__item ${r.ok ? 'is-ok' : ''}">
        <span class="report__q">${r.i + 1}. ${r.q.q} ${r.ok ? '✓' : '✗'}</span>
        <span class="report__a">정답 <b>${r.real}</b> · 내 답 <b>${r.mine}</b></span>
        <span class="report__note">${r.ok ? '정답 — 이건 확실히 알고 있네요.' : r.q.jab}</span>
      </li>`)
    .join('');

  st.verdict = st.ch ? judge(score, st.ch.s, { lowerBetter: false, unit: '점' }) : null;
  renderVerdict();
  fillShare($('#challengeUrl'), challengeLink());
  show('resultView');
  saveRecent({
    app: 'quiz',
    title: `${exam.n}님 모의고사 ${score}점`,
    sub: `${grade} · ${topText(top)}`,
    url: challengeLink(),
  });
  buildCard(rows, exam, grade);
}

function challengeLink() {
  if (!resultExam) return '';
  return makeChallengeUrl('/quiz/', {
    k: 'quiz', n: st.name, s: st.score, l: `${st.score}점`, p: st.top,
    x: { e: b64e(resultExam).slice(0, 900) },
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
    box.innerHTML = `<span class="verdict__head">기록 비교</span><span class="verdict__diff">${st.ch.n}님 ${st.ch.s}점</span>`;
    return;
  }
  box.className = `verdict verdict--${st.verdict.result}`;
  box.innerHTML = `
    <span class="verdict__head">${st.verdict.head}</span>
    <span class="verdict__diff">내 ${st.score}점 vs ${st.ch.n}님 ${st.ch.s}점</span>
    <span class="verdict__sub">${st.verdict.diffText}</span>`;
}

async function buildCard(rows, exam, grade) {
  try {
    const wrong = rows.filter((r) => !r.ok);
    await makeResultCard({
      app: 'quiz',
      emoji: '📝',
      accent: '#FF9F45',
      title: '찐친 모의고사 · 성적표',
      valueText: `${st.score}점`,
      caption: `${exam.n}님 문제 8문항 중 ${st.correct}개 정답`,
      top: st.top,
      grade,
      verdict: st.verdict ? { result: st.verdict.result, head: st.verdict.head, diffText: st.verdict.diffText } : null,
      comparison: st.ch
        ? [{ k: '나', v: `${st.score}점`, me: true }, { k: `${st.ch.n}님`, v: `${st.ch.s}점` }]
        : null,
      line: wrong.length ? `가장 아쉬운 오답: “${wrong[0].q.q}” — 정답은 ${wrong[0].real}` : '8문항 전부 정답. 이건 거의 가족입니다.',
      name: st.name,
    });
  } catch (err) {
    console.error('카드 생성 실패', err);
  }
}

/* ---------------- 가상 친구 ---------------- */
function virtualExam() {
  const name = VIRTUAL_NAMES[Math.floor(Math.random() * VIRTUAL_NAMES.length)];
  return { n: name, a: QS.map(() => Math.floor(Math.random() * 4)) };
}

/* ---------------- 이벤트 ---------------- */
$('#startBtn').addEventListener('click', () => {
  const fallback = st.exam ? '응시자' : '나';
  const name = readName($('#playerName'), fallback);
  if (st.exam) {
    startQuiz('B', name, st.exam);
  } else {
    startQuiz('A', name, null);
  }
});

$('#practiceBtn').addEventListener('click', () => {
  const exam = virtualExam();
  st.virtual = true;
  st.name = '나';
  startQuiz('B', '나', exam);
  st.virtual = true;
  sync();
});

$('#quizBack').addEventListener('click', () => {
  if (st.idx === 0) return;
  st.idx -= 1;
  renderQuestion();
});

$('#previewBtn').addEventListener('click', () => {
  if (!window.__quizExam) return;
  st.role = 'B';
  st.exam = window.__quizExam;
  st.virtual = true;
  // 가상 친구가 대충 찍은 답으로 채점 미리보기
  const mine = QS.map(() => Math.floor(Math.random() * 4));
  st.name = '가상 친구';
  gradeIt(mine);
});

$('#remakeBtn').addEventListener('click', () => {
  history.replaceState(null, '', '/quiz/');
  const n = (window.__quizExam && window.__quizExam.n) || '나';
  st.role = 'A';
  st.exam = null;
  st.ch = null;
  startQuiz('A', n, null);
});

$('#retryBtn').addEventListener('click', () => {
  if (st.exam) startQuiz('B', '나', st.exam);
  else {
    show('introView');
  }
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl || !window.__card || window.__card.app !== 'quiz' || !window.__card.ok) {
      await buildCard(QS.map((q, i) => ({ q, i, ok: true, mine: '', real: '' })), resultExam || { n: '친구' }, st.grade);
    }
    const a = document.createElement('a');
    a.href = window.__cardUrl;
    a.download = `찐친모의고사-${st.score}점.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.__lastDownload = { filename: a.download, length: window.__cardUrl.length, at: Date.now() };
    toast('성적표 PNG 저장을 시작했어요');
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyInvite() {
  const url = $('#inviteUrl').value;
  const ok = await copyText(url);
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
function applyBIntro() {
  st.role = 'B';
  $('#introTitle').textContent = `${st.exam.n}님의 모의고사`;
  $('#introDesc').textContent = `8문항 100점 만점. ${st.exam.n}님이 고른 정답을 맞혀 보세요. 이름을 적고 시작합니다.`;
  $('#startBtn').textContent = '📝 8문항 풀기 시작';
  const panel = $('#practiceBtn').closest('.panel');
  if (panel) panel.classList.add('hidden');
  const h1 = document.querySelector('.apphead h1');
  if (h1) h1.textContent = `${st.exam.n}님을 맞춰봐`;
}

function boot() {
  const quizParam = params.get('quiz');
  st.ch = readChallenge(params, 'quiz');

  if (quizParam) {
    try {
      const parsed = b64d(quizParam);
      if (parsed && parsed.a && parsed.a.length === QS.length) {
        st.exam = { n: String(parsed.n || '친구').slice(0, 10), a: parsed.a.map((v) => Number(v) || 0) };
        applyBIntro();
      }
    } catch (err) {
      console.warn('시험지 링크 해석 실패', err);
      toast('시험지 링크를 읽지 못했어요', 'warn');
    }
  }

  if (st.ch) {
    // 도전장에는 같은 시험지가 함께 담겨 있다
    if (st.ch.x && st.ch.x.e) {
      try {
        const exam = b64d(st.ch.x.e);
        if (exam && exam.a && exam.a.length === QS.length) {
          st.exam = { n: String(exam.n || '친구').slice(0, 10), a: exam.a };
          applyBIntro();
        }
      } catch (e) { /* noop */ }
    }
    renderChallengeBanner($('#challengeBanner'), st.ch, {
      valueText: `${st.ch.s}점`,
      metricLabel: '찐친 점수',
      sub: `같은 시험지 배틀 · ${st.ch.n}님 점수를 넘으면 WIN`,
    });
  }

  sync();
  window.__quizReady = true;
}
boot();
