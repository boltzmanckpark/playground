import {
  $, $$, loadApp, b64e, b64d, absoluteUrl, copyText, toast, saveRecent,
  makeCard, downloadCard, roundRect, setFont, wrapLines, mulberry32, hashStr, CARD_FONT,
} from '../assets/js/core.js';

loadApp('couple');

/* ---------------------------------------------------------------
   8문항
   --------------------------------------------------------------- */
const QS = [
  {
    id: 'contact', q: '연락 텀, 어느 쪽이 편해?',
    opts: ['틈날 때마다 바로바로', '중요한 것만 하루 두세 번'],
    w: 1.2, diff: 55,
    same: '연락 리듬이 똑같아서 서로 기다리게 만들지 않아요.',
    diffText: '한 명은 초조해지고 한 명은 숨이 막히는 조합. “하루 몇 번” 규칙만 정해도 절반은 해결됩니다.',
  },
  {
    id: 'plan', q: '데이트를 정할 때 나는?',
    opts: ['동선·예약까지 미리 짜는 편', '그날 기분 따라 즉흥적으로'],
    w: 1.0, diff: 50,
    same: '계획 세우는 속도가 같아서 여행·주말이 편안합니다.',
    diffText: '한 명은 예약부터, 한 명은 “가서 정하자”. 서로 한 번씩 양보하면 오히려 밸런스가 좋아요.',
  },
  {
    id: 'fight', q: '싸우면 어떻게 푸는 게 좋아?',
    opts: ['바로 말해서 그날 안에 풀기', '시간을 두고 정리한 뒤 얘기'],
    w: 1.3, diff: 62,
    same: '갈등 해소 속도가 같아서 싸움도 오래 안 갑니다.',
    diffText: '한 명은 그날 끝내야 하고, 한 명은 하루가 필요해요. “내일 저녁에 다시 얘기” 약속 하나면 해결됩니다.',
  },
  {
    id: 'express', q: '애정 표현은 어느 쪽?',
    opts: ['말로 자주 “좋아해”', '행동으로 조용히 챙기기'],
    w: 1.1, diff: 45,
    same: '사랑을 확인하는 언어가 같아서 서운할 일이 적어요.',
    diffText: '말로 확인하고 싶은 사람과 행동으로 보여주는 사람. 말 한마디가 행동 세 번보다 클 때가 있어요.',
  },
  {
    id: 'weekend', q: '주말 데이트는?',
    opts: ['밖으로 나가야 충전돼', '집에서 뒹굴어야 충전돼'],
    w: 1.0, diff: 70,
    same: '주말에 충전하는 방식이 같아서 쉬는 날이 편합니다.',
    diffText: '한 명은 나가야 살고, 한 명은 집이 세상. 주말 하나는 나가고 하나는 집콕, 번갈아 하면 좋아요.',
  },
  {
    id: 'reply', q: '답장 속도는?',
    opts: ['3분 안에 답하는 편', '몇 시간 뒤에 몰아서'],
    w: 0.9, diff: 40,
    same: '답장 속도가 비슷해서 기다리는 쪽이 없어요.',
    diffText: '빠른 답장이 곧 애정인 사람과, 느린 답장이 곧 무관심은 아닌 사람. 이건 대화로 자주 풀어야 해요.',
  },
  {
    id: 'anniv', q: '기념일은?',
    opts: ['하나도 빠짐없이 챙겨야', '마음이 중요, 형식은 유연하게'],
    w: 0.8, diff: 50,
    same: '기념일의 무게가 같아서 서운함이 없습니다.',
    diffText: '챙기는 쪽과 흘려보내는 쪽이 되기 쉬운 조합. 100일·생일만이라도 캘린더에 같이 적어 두세요.',
  },
  {
    id: 'future', q: '미래 계획은?',
    opts: ['구체적으로 같이 그려보고 싶어', '흐르는 대로, 지금이 좋으면 돼'],
    w: 1.2, diff: 65,
    same: '미래를 그리는 속도가 같아서 같은 방향을 보고 있어요.',
    diffText: '한 명은 3년 뒤 집을, 한 명은 오늘 저녁을 생각해요. “올해 안에 하나” 정도만 맞춰도 충분합니다.',
  },
];

const BANDS = [
  { min: 90, label: '운명급 찐궁합', line: '주변에서 이미 한 몸으로 보고 있을 확률 99%. 이 정도면 안 헤어지는 게 더 어렵습니다.' },
  { min: 80, label: '거의 반쪽', line: '취향·속도가 놀랄 만큼 겹쳐요. 큰 결정만 같이 의논하면 오래갑니다.' },
  { min: 70, label: '썸 탈출 직전', line: '다른 점이 설렘으로 작동하는 구간. 지금 한 걸음만 더 나가면 됩니다.' },
  { min: 60, label: '노력형 케미', line: '좋아하는 마음은 충분한데 속도가 달라요. 말로 맞춰 가면 훨씬 편해집니다.' },
  { min: 0, label: '서로 다른 별', line: '정반대라서 더 재미있는 조합. 서로의 방식을 ‘틀림’이 아니라 ‘다름’으로 보면 오래갑니다.' },
];

const DATE_BY_MODE = {
  '00': { title: '한강 자전거 + 예약해 둔 맛집 코스', desc: '계획형 밖돌이 조합. 오전 자전거, 점심 예약 맛집, 저녁 노을 산책까지 한 번에.' },
  '01': { title: '지도 없이 걷는 골목 산책', desc: '즉흥 밖돌이 조합. 발길 닿는 카페와 골목 사진으로 하루가 채워집니다.' },
  '10': { title: '집에서 영화 2편 + 배달 세팅', desc: '계획형 집돌이 조합. 볼 영화 미리 정하고, 배달은 픽업 시간까지 예약해 두면 완벽.' },
  '11': { title: '아무것도 안 정하고 뒹굴다가 배달', desc: '즉흥 집돌이 조합. 늦잠 → 늦은 점심 → 밤 영화. 이게 제일 힐링입니다.' },
};

const PERSONA_CONTACT = ['답장 빠른', '느긋한'];
const PERSONA_PLACE = ['밖돌이', '집돌이'];
const PERSONA_EXPR = ['표현파', '행동파'];

const VIRTUAL_NAMES = ['민지', '지훈', '서연', '도윤', '하늘', '준서', '예린', '태오'];

/* ---------------------------------------------------------------
   상태
   --------------------------------------------------------------- */
let inviter = null; // {n, a}
let quiz = null; // {role, name, answers, idx, virtual}
let result = null;
const params = new URLSearchParams(location.search);

/* ---------------------------------------------------------------
   유틸
   --------------------------------------------------------------- */
function persona(answers) {
  return `${PERSONA_CONTACT[answers[0]]} ${PERSONA_PLACE[answers[4]]} · ${PERSONA_EXPR[answers[3]]}`;
}

function bandOf(score) {
  return BANDS.find((b) => score >= b.min) || BANDS[BANDS.length - 1];
}

function clampAnswers(arr) {
  return QS.map((q, i) => (Number(arr[i]) === 1 ? 1 : 0));
}

function evaluate(aa, bb) {
  let num = 0;
  let den = 0;
  const rows = QS.map((q, i) => {
    const same = aa[i] === bb[i];
    const s = same ? 100 : q.diff;
    num += s * q.w;
    den += 100 * q.w;
    return { q, i, same, a: q.opts[aa[i]], b: q.opts[bb[i]] };
  });
  const score = Math.max(38, Math.min(99, Math.round((num / den) * 100)));

  const matches = rows.filter((r) => r.same).sort((x, y) => y.q.w - x.q.w);
  const diffs = rows.filter((r) => !r.same).sort((x, y) => y.q.w - x.q.w);

  const chem = matches.length
    ? matches.slice(0, 2).map((r) => r.q.same).join(' ')
    : '정답이 다른 게 아니라 취향이 다른 것. 서로의 방식을 배우는 중이에요.';
  const conflict = diffs.length
    ? diffs.slice(0, 1).map((r) => r.q.diffText).join(' ')
    : '갈등 포인트가 거의 없어요. 이 정도면 서로의 잔소리가 유일한 갈등일지도.';

  const mode = `${bb[4]}${bb[1]}`;
  const date = DATE_BY_MODE[mode] || DATE_BY_MODE['00'];

  return { score, band: bandOf(score), rows, chem, conflict, date };
}

/* ---------------------------------------------------------------
   화면 전환
   --------------------------------------------------------------- */
function show(view) {
  ['introView', 'quizView', 'inviteView', 'resultView'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', id !== view);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.__couple) {
    window.__couple.stage = { introView: 'intro', quizView: 'quiz', inviteView: 'invite', resultView: 'result' }[view];
  }
}

/* ---------------------------------------------------------------
   퀴즈
   --------------------------------------------------------------- */
function startQuiz({ role, name, virtual = false, answers = null }) {
  quiz = { role, name, virtual, answers: answers || [], idx: 0 };
  $('#quizWho').textContent = virtual ? `${name} · 가상 상대와 연습` : role === 'B' ? `${name}의 답변` : `${name}의 답변`;
  show('quizView');
  renderQuestion();
}

function renderQuestion() {
  const q = QS[quiz.idx];
  const total = QS.length;
  $('#qNo').textContent = `Q${quiz.idx + 1}`;
  $('#qText').textContent = q.q;
  $('#quizCount').textContent = `${quiz.idx + 1} / ${total}`;
  const pct = Math.round(((quiz.idx + 1) / total) * 100);
  $('#quizFill').style.width = `${pct}%`;
  $('#quizPct').textContent = `${pct}%`;
  $('#quizBack').classList.toggle('hidden', quiz.idx === 0);
  $('#quizBack').disabled = quiz.idx === 0;

  const picked = quiz.answers[quiz.idx];
  $('#qOpts').innerHTML = q.opts
    .map(
      (opt, i) => `
      <button class="q-opt ${picked === i ? 'is-on' : ''}" type="button" data-opt="${i}">
        <span class="q-opt__key">${i === 0 ? 'A' : 'B'}</span>
        <span>${opt}</span>
      </button>`
    )
    .join('');

  $$('#qOpts .q-opt').forEach((btn) => {
    btn.addEventListener('click', () => pickOption(Number(btn.dataset.opt)));
  });
  const card = $('#qCard');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
}

function pickOption(i) {
  quiz.answers[quiz.idx] = i;
  $$('#qOpts .q-opt').forEach((btn) => btn.classList.toggle('is-on', Number(btn.dataset.opt) === i));
  if (quiz.idx < QS.length - 1) {
    setTimeout(() => {
      quiz.idx += 1;
      renderQuestion();
    }, 170);
  } else {
    setTimeout(finishQuiz, 220);
  }
}

function finishQuiz() {
  const me = { n: quiz.name, a: quiz.answers.slice() };
  if (quiz.virtual) {
    const partner = virtualPartner(quiz.name);
    renderResult({ a: me, b: partner, virtual: true, note: '가상 상대와의 연습 결과예요. 링크를 보내면 진짜 궁합이 나옵니다.' });
    return;
  }
  if (quiz.role === 'B' && inviter) {
    const partner = { n: inviter.n, a: clampAnswers(inviter.a) };
    renderResult({ a: partner, b: me, virtual: false, note: `${partner.n}님이 보낸 초대에 답했어요. 두 사람의 실제 답변으로 계산했습니다.` });
    return;
  }
  // A: 초대 링크 생성
  const link = absoluteUrl('/couple/', { invite: b64e({ n: me.n, a: me.a }) });
  $('#inviteUrl').value = link;
  $('#inviteName').textContent = me.n;
  window.__lastShareUrl = link;
  window.__coupleMe = me;
  window.__couple = { ...(window.__couple || {}), stage: 'invite', inviteUrl: link, answers: me.a };
  show('inviteView');
}

function virtualPartner(myName) {
  const name = VIRTUAL_NAMES[Math.floor(Math.random() * VIRTUAL_NAMES.length)];
  const answers = QS.map(() => Math.floor(Math.random() * 2));
  return { n: name === myName ? '가상 상대' : name, a: answers, virtual: true };
}

/* ---------------------------------------------------------------
   결과
   --------------------------------------------------------------- */
let resultData = null;

function renderResult({ a, b, virtual = false, note = '', shared = false }) {
  const ev = evaluate(a.a, b.a);
  resultData = { a, b, ev, virtual };
  const url = absoluteUrl('/couple/', { r: b64e({ a, b }) });

  $('#scoreValue').textContent = '0';
  $('#scoreBand').textContent = ev.band.label;
  $('#scoreNames').textContent = `${a.n} × ${b.n}`;
  $('#scoreLine').textContent = ev.band.line;
  $('#scoreRing').style.setProperty('--pct', ev.score);
  $('#scoreBarFill').style.width = `${ev.score}%`;
  $('#scoreBarFill').style.transition = 'none';
  requestAnimationFrame(() => {
    $('#scoreBarFill').style.transition = '';
    $('#scoreBarFill').style.width = `${ev.score}%`;
  });

  // 숫자 카운트업
  const start = performance.now();
  const target = ev.score;
  function tick(now) {
    const t = Math.min(1, (now - start) / 700);
    $('#scoreValue').textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  $('#chemText').textContent = ev.chem;
  $('#conflictText').textContent = ev.conflict;
  $('#dateText').textContent = `${ev.date.title} — ${ev.date.desc}`;

  $('#compareDesc').textContent = `${a.n}은 ${persona(a.a)}, ${b.n}은 ${persona(b.a)}. 서버 없이 링크로만 오간 진짜 답변입니다.`;
  $('#compareList').innerHTML = ev.rows
    .map(
      (r) => `
      <li class="cmp ${r.same ? 'is-same' : 'is-diff'}">
        <div class="cmp__q">
          <span class="cmp__mark">${r.same ? '✓' : '!'}</span>
          <span>${r.q.q}</span>
        </div>
        <div class="cmp__answers">
          <div class="cmp__who"><b>${a.n}</b>${r.a}</div>
          <div class="cmp__who"><b>${b.n}</b>${r.b}</div>
        </div>
      </li>`
    )
    .join('');

  const banner = $('#resultBanner');
  let text = note;
  if (virtual) text = text || '가상 상대와의 미리보기 결과예요. 실제 궁합은 상대가 답해야 나옵니다.';
  else if (shared) text = '친구가 보낸 궁합 결과예요. 두 사람의 실제 답변이 담겨 있습니다.';
  if (text) {
    banner.textContent = text;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  $('#shareUrl').value = url;
  window.__lastShareUrl = url;
  window.__couple = {
    stage: 'result',
    score: ev.score,
    band: ev.band.label,
    names: [a.n, b.n],
    virtual,
    compareRows: ev.rows.length,
    matches: ev.rows.filter((r) => r.same).length,
    url,
    chem: ev.chem,
    conflict: ev.conflict,
    date: ev.date.title,
  };

  saveRecent({
    app: 'couple',
    title: `${a.n} × ${b.n} 찐궁합`,
    sub: `${ev.score}% · ${ev.band.label}`,
    url,
  });

  renderCard(a, b, ev).catch((err) => console.error('카드 생성 실패', err));
  history.replaceState(null, '', url);
  show('resultView');
  window.__coupleReady = true;
}

/* ---------------------------------------------------------------
   Canvas 카드 (1080×1350)
   --------------------------------------------------------------- */
function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.76);
  ctx.bezierCurveTo(cx - s * 1.42, cy - s * 0.38, cx - s * 0.56, cy - s * 1.12, cx, cy - s * 0.34);
  ctx.bezierCurveTo(cx + s * 0.56, cy - s * 1.12, cx + s * 1.42, cy - s * 0.38, cx, cy + s * 0.76);
  ctx.closePath();
}

async function renderCard(a, b, ev) {
  const W = 1080;
  const H = 1350;
  return makeCard({
    app: 'couple',
    width: W,
    height: H,
    draw: (ctx) => {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#220b28');
      g.addColorStop(0.5, '#330f36');
      g.addColorStop(1, '#170a24');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W / 2, 340, 20, W / 2, 340, 640);
      glow.addColorStop(0, 'rgba(255,123,169,.34)');
      glow.addColorStop(1, 'rgba(255,123,169,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      const rand = mulberry32(hashStr(`${a.n}${b.n}${ev.score}`));
      ctx.save();
      for (let i = 0; i < 18; i += 1) {
        const x = rand() * W;
        const y = rand() * H;
        const s = 8 + rand() * 22;
        ctx.globalAlpha = 0.05 + rand() * 0.07;
        heartPath(ctx, x, y, s);
        ctx.fillStyle = '#ff7ba9';
        ctx.fill();
      }
      ctx.restore();

      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center';
      setFont(ctx, 21, 800);
      ctx.fillStyle = '#ffb9cf';
      ctx.fillText('2 0 2 6   L O V E   R E P O R T', W / 2, 64);

      setFont(ctx, 54, 900);
      ctx.fillStyle = '#fff3f8';
      ctx.fillText('우리 둘 찐궁합', W / 2, 132);

      // 하트 + 점수
      const hx = W / 2;
      const hy = 432;
      const hg = ctx.createLinearGradient(hx - 230, hy - 210, hx + 230, hy + 210);
      hg.addColorStop(0, '#ffb2c9');
      hg.addColorStop(0.5, '#ff5d8f');
      hg.addColorStop(1, '#b49cff');
      ctx.save();
      ctx.shadowColor = 'rgba(255,93,143,.45)';
      ctx.shadowBlur = 55;
      heartPath(ctx, hx, hy, 248);
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.restore();

      setFont(ctx, 112, 900);
      const scoreText = String(ev.score);
      const sw = ctx.measureText(scoreText).width;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2a0716';
      ctx.fillText(scoreText, hx - sw / 2 - 8, hy + 40);
      setFont(ctx, 40, 900);
      ctx.fillText('%', hx + sw / 2 - 2, hy + 40);

      ctx.textAlign = 'center';
      setFont(ctx, 44, 900);
      ctx.fillStyle = '#fff3f8';
      ctx.fillText(`${a.n} × ${b.n}`, W / 2, 700);

      setFont(ctx, 30, 800);
      ctx.fillStyle = '#ffb9cf';
      ctx.fillText(ev.band.label, W / 2, 750);

      // 3개 블록
      const blocks = [
        { k: '케미 포인트', v: ev.chem, color: '#6ef3b6' },
        { k: '팩폭 갈등 포인트', v: ev.conflict, color: '#ff9dbb' },
        { k: '추천 데이트', v: ev.date.title, color: '#c8b8ff' },
      ];
      let y = 800;
      blocks.forEach((blk) => {
        roundRect(ctx, 80, y, W - 160, 138, 22);
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.12)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = blk.color;
        ctx.fillRect(80, y + 24, 6, 90);
        setFont(ctx, 21, 800);
        ctx.textAlign = 'left';
        ctx.fillStyle = blk.color;
        ctx.fillText(blk.k, 110, y + 32);
        setFont(ctx, 24, 600);
        ctx.fillStyle = '#f2ecff';
        wrapLines(ctx, blk.v, W - 250).slice(0, 2).forEach((line, i) => {
          ctx.fillText(line, 110, y + 68 + i * 31);
        });
        y += 154;
      });

      setFont(ctx, 19, 600);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.fillText('바이럴 놀이터 · viral playground', W / 2, H - 42);
    },
  });
}

/* ---------------------------------------------------------------
   이벤트
   --------------------------------------------------------------- */
$('#startBtn').addEventListener('click', () => {
  const name = ($('#coupleName').value || '').trim().slice(0, 10) || (inviter ? '친구' : '나');
  if (inviter) {
    startQuiz({ role: 'B', name });
  } else {
    startQuiz({ role: 'A', name });
  }
});

$('#soloBtn').addEventListener('click', () => {
  const name = ($('#coupleName').value || '').trim().slice(0, 10) || '나';
  startQuiz({ role: 'A', name, virtual: true });
});

$('#quizBack').addEventListener('click', () => {
  if (!quiz || quiz.idx === 0) return;
  quiz.idx -= 1;
  renderQuestion();
});

function copyInvite() {
  const url = $('#inviteUrl').value;
  copyText(url).then((ok) => {
    toast(ok ? '초대 링크 복사 완료! 상대에게 붙여넣기 하세요' : '복사가 막혔어요. 링크를 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
  });
}
$('#copyInvite').addEventListener('click', copyInvite);
$('#shareKakao').addEventListener('click', copyInvite);

$('#virtualBtn').addEventListener('click', () => {
  const me = window.__coupleMe;
  if (!me) {
    toast('먼저 내 답변이 필요해요', 'warn');
    return;
  }
  renderResult({ a: { n: me.n, a: me.a }, b: virtualPartner(me.n), virtual: true });
});

$('#inviteRetry').addEventListener('click', () => {
  if (window.__coupleMe) {
    startQuiz({ role: 'A', name: window.__coupleMe.n, answers: window.__coupleMe.a.slice() });
  } else {
    show('introView');
  }
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl && resultData) {
      await renderCard(resultData.a, resultData.b, resultData.ev);
    }
    downloadCard(`찐궁합-${resultData.a.n}-${resultData.b.n}.png`);
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyResult() {
  const url = $('#shareUrl').value || window.__lastShareUrl;
  const ok = await copyText(url);
  toast(ok ? '결과 링크를 복사했어요' : '복사가 막혔어요. 주소창 링크를 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyResult').addEventListener('click', copyResult);
$('#copyResult2').addEventListener('click', copyResult);

$('#restartBtn').addEventListener('click', () => {
  inviter = null;
  resultData = null;
  quiz = null;
  history.replaceState(null, '', '/couple/');
  $('#inviteBanner').classList.add('hidden');
  $('#introTitle').textContent = '먼저 내 답부터';
  $('#introDesc').textContent = '이름을 적고 8문항에 답하면, 상대에게 보낼 초대 링크가 만들어집니다.';
  show('introView');
});

/* ---------------------------------------------------------------
   부팅
   --------------------------------------------------------------- */
function boot() {
  window.__couple = { stage: 'intro' };

  const inviteParam = params.get('invite');
  const resultParam = params.get('r');

  if (resultParam) {
    try {
      const parsed = b64d(resultParam);
      if (parsed && parsed.a && parsed.b) {
        const a = { n: String(parsed.a.n || '나').slice(0, 10), a: clampAnswers(parsed.a.a) };
        const b = { n: String(parsed.b.n || '친구').slice(0, 10), a: clampAnswers(parsed.b.a) };
        renderResult({ a, b, shared: true });
        return;
      }
    } catch (err) {
      console.warn('결과 링크 해석 실패', err);
      toast('결과 링크를 읽지 못했어요', 'warn');
    }
  }

  if (inviteParam) {
    try {
      const parsed = b64d(inviteParam);
      if (parsed && parsed.n) {
        inviter = { n: String(parsed.n).slice(0, 10), a: parsed.a };
        $('#inviteBanner').classList.remove('hidden');
        $('#inviteBannerTitle').textContent = `${inviter.n}님이 초대했어요 💌`;
        $('#inviteBannerDesc').textContent = `${inviter.n}님은 이미 8문항에 답했어요. 내 이름을 적고 답하면 두 사람의 찐궁합이 나옵니다.`;
        $('#introTitle').textContent = '내 차례!';
        $('#introDesc').textContent = '이름을 적고 8문항에 답하면, 두 사람의 실제 답변을 1:1로 비교한 결과가 바로 나옵니다.';
        window.__couple = { stage: 'intro', inviteFrom: inviter.n, inviteAnswers: inviter.a.length };
      }
    } catch (err) {
      console.warn('초대 링크 해석 실패', err);
      toast('초대 링크를 읽지 못했어요. 다시 받아 볼까요?', 'warn');
    }
  }

  window.__coupleReady = true;
}

boot();
