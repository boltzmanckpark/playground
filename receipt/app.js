import {
  $, $$, loadApp, b64e, b64d, absoluteUrl, copyText, toast, saveRecent, getRecent,
  makeCard, downloadCard, roundRect, drawText, setFont, wrapLines, mulberry32, hashStr,
  fmtNum, CARD_FONT, MONO_FONT,
} from '../assets/js/core.js';

loadApp('receipt');

/* ---------------------------------------------------------------
   데이터: 8개 항목 (값 0~100 → 금액 환산 + 팩폭 한 줄)
   --------------------------------------------------------------- */
const ITEMS = [
  {
    key: 'shop', emoji: '🛍', label: '지름신 강림', unit: '회', rate: 35000, max: 100,
    default: 62,
    note: ['장바구니에 담아두고 안 사는 강철 멘탈. 존경합니다.',
      '‘이 정도면 나름 절약했지’ 하기 딱 좋은 지출.',
      '택배 기사님이 현관 비밀번호를 외우셨을 확률 92%.'],
  },
  {
    key: 'overtime', emoji: '🌙', label: '야근·야자 시간', unit: '시간', rate: 12000, max: 600,
    default: 71,
    note: ['칼퇴의 화신. 회사에서 당신을 잘 찾지 않습니다.',
      '야근이 취미는 아니지만 취미처럼 반복 중.',
      '회사 조명 아래 산 2026년. 회사가 제일 편한 집이 되었습니다.'],
  },
  {
    key: 'caffeine', emoji: '☕', label: '카페인 섭취', unit: '잔', rate: 4000, max: 900,
    default: 88,
    note: ['카페인 없이도 굴러가는 튼튼한 몸. 부럽습니다.',
      '‘오늘만 마시자’를 365일 반복 중.',
      '혈관에 아메리카노가 흐르는 중. 커피값으로 지방 소도시 하나 삽니다.'],
  },
  {
    key: 'workout', emoji: '🏃', label: '운동한 날', unit: '일', rate: 12000, max: 200,
    default: 24,
    note: ['운동은 늘 ‘다음 주 월요일’에 있습니다.',
      '헬스장 3개월 끊고 1개월 다닌 그쪽이시군요.',
      '올해의 몸값 상승. 근육이 그 증거입니다.'],
  },
  {
    key: 'people', emoji: '🫂', label: '인간관계 유지', unit: '명', rate: 30000, max: 80,
    default: 55,
    note: ['인간관계 다이어트 성공. 연락처가 고요합니다.',
      '만나면 즐겁고 헤어지면 아쉬운, 적당한 사회생활.',
      '당신의 캘린더는 회의실이 아니라 술자리로 가득.'],
  },
  {
    key: 'phone', emoji: '📱', label: '폰과의 동거', unit: '시간', rate: 3000, max: 3000,
    default: 79,
    note: ['폰을 내려놓는 용기. 올해의 명장면.',
      '하루 3시간, 딱 ‘무난한 현대인’ 그 자체.',
      '숏폼 속도로 인생을 스크롤 중. 손가락이 제일 열일합니다.'],
  },
  {
    key: 'sleep', emoji: '🛌', label: '잃어버린 잠', unit: '시간', rate: 4000, max: 1500,
    default: 44,
    note: ['잠은 충분히, 인생은 아직 부족한 조합.',
      '주말 몰아자기로 버티는 대한민국 표준 수면.',
      '수면 부족으로 얻은 다크서클, 이건 무료로 드렸습니다.'],
  },
  {
    key: 'love', emoji: '💘', label: '설렘 지출', unit: '번', rate: 45000, max: 40,
    default: 33,
    note: ['설렘보다 평온. 올해는 나를 사랑한 해.',
      '썸의 온도 36.5도. 미지근해서 오래가는 중.',
      '심장이 1년 내내 인턴 중. 설렘 지출 과다.'],
  },
];

const VERDICTS = {
  shop: '당신의 2026은 ‘일단 담아두고 결제’의 해. 통장은 얇아졌지만 취향은 두꺼워졌습니다.',
  overtime: '2026년 당신의 최애 장소는 사무실. 야근 수당은 어디로 갔을까요.',
  caffeine: '2026년 당신의 혈액형은 아메리카노. 심장은 아직 성실히 뛰고 있습니다.',
  workout: '운동은 마음속에서만 1등. 내년에는 몸도 같이 따라와 주길.',
  people: '당신의 2026은 사람으로 채운 해. 통장은 비었지만 인맥은 두툼합니다.',
  phone: '2026년 당신의 손가락이 가장 성실했습니다. 세상 돌아가는 건 숏폼으로 다 봤죠.',
  sleep: '잠을 아껴 산 2026년. 그 시간에 뭘 했는지는 기억이 안 납니다.',
  love: '2026년 당신의 심장은 쉬지 않았습니다. 설렘은 무료지만 데이트는 유료.',
  none: '2026년 당신은 적당히 일하고 적당히 쉬었습니다. 이 정도면 성공한 한 해.',
};

const COUPONS = [
  '야근 1회 면제권', '지름신 강림 1회 무효권', '‘이번엔 진짜’ 운동 재도전권',
  '카톡 답장 24시간 유예권', '사교 모드 1일 휴무권', '폰 배터리 즉시 100% 충전권',
  '숙면 8시간 소원권', '썸 상대가 먼저 연락 오는 권', '월요일 3시간 지연권',
  '회식 1회 조기 귀가권', '월급날 충동구매 1회 보류권', '아무것도 안 해도 되는 일요일 1일',
];

let state = {
  name: '',
  v: ITEMS.map((it) => it.default),
};

/* ---------------------------------------------------------------
   계산
   --------------------------------------------------------------- */
function compute(s) {
  const rows = ITEMS.map((item, i) => {
    const value = Number(s.v[i]) || 0;
    const amount = Math.round((value / 100) * item.max) * item.rate;
    const tier = value < 34 ? 0 : value < 68 ? 1 : 2;
    return {
      ...item,
      value,
      displayValue: Math.round((value / 100) * item.max),
      amount,
      note: item.note[tier],
      tier,
    };
  });
  const total = rows.reduce((sum, r) => sum + r.amount, 0);
  let top = rows[0];
  rows.forEach((r) => {
    if (r.value > top.value) top = r;
  });
  const verdict = top.value < 30 ? VERDICTS.none : VERDICTS[top.key];
  const seed = hashStr(`${s.name}|${s.v.join(',')}`);
  const rand = mulberry32(seed);
  const coupon = COUPONS[Math.floor(rand() * COUPONS.length)];
  const no = `NO. 2026-${String(Math.floor(rand() * 900000) + 100000)}`;
  return { rows, total, verdict, coupon, no, seed, topKey: top.key };
}

/* ---------------------------------------------------------------
   입력 UI
   --------------------------------------------------------------- */
function renderSliders() {
  $('#sliders').innerHTML = ITEMS.map(
    (it, i) => `
    <div class="slider-row">
      <label class="slider-row__head" for="sl-${it.key}">
        <span class="slider-row__emoji" aria-hidden="true">${it.emoji}</span>
        <span class="slider-row__label">${it.label}</span>
        <span class="slider-row__value" id="val-${it.key}"></span>
      </label>
      <input id="sl-${it.key}" data-i="${i}" type="range" min="0" max="100" step="1" value="${state.v[i]}" aria-label="${it.label}" />
      <span class="slider-row__amount" id="amt-${it.key}"></span>
    </div>`
  ).join('');

  $$('#sliders input[type=range]').forEach((input) => {
    const i = Number(input.dataset.i);
    const item = ITEMS[i];
    const sync = () => {
      state.v[i] = Number(input.value);
      input.style.setProperty('--p', `${input.value}%`);
      const dv = Math.round((state.v[i] / 100) * item.max);
      const amount = dv * item.rate;
      $(`#val-${item.key}`).textContent = `${dv.toLocaleString('ko-KR')}${item.unit}`;
      $(`#amt-${item.key}`).textContent = `≈ ${fmtNum(amount)}원 · ${item.note[state.v[i] < 34 ? 0 : state.v[i] < 68 ? 1 : 2]}`;
    };
    input.addEventListener('input', sync);
    sync();
  });
}

/* ---------------------------------------------------------------
   결과 렌더
   --------------------------------------------------------------- */
function renderResult(showBannerText = '') {
  const data = compute(state);
  const name = (state.name || '이름 없는 소비자').slice(0, 12);

  $('#rcpName').textContent = name;
  $('#rcpItems').innerHTML = data.rows
    .map(
      (r) => `
      <li>
        <div class="rcp-item__line">
          <span class="rcp-item__name">${r.label}</span>
          <span class="rcp-item__leader"></span>
          <span class="rcp-item__amount">${fmtNum(r.amount)}</span>
        </div>
        <p class="rcp-item__note">└ ${r.note}</p>
      </li>`
    )
    .join('');
  $('#rcpTotal').textContent = `₩ ${fmtNum(data.total)}`;
  $('#rcpVerdict').textContent = data.verdict;
  $('#rcpCoupon').textContent = data.coupon;
  $('#rcpNo').textContent = data.no;

  // 바코드
  const rand = mulberry32(data.seed);
  let x = 0;
  const bars = [];
  while (x < 300) {
    const w = 1 + Math.floor(rand() * 3);
    bars.push(`<rect x="${x}" y="0" width="${w}" height="44" fill="#191919"/>`);
    x += w + 1 + Math.floor(rand() * 3);
  }
  $('#rcpBarcode').innerHTML = `<svg viewBox="0 0 300 44" preserveAspectRatio="none" style="width:100%;height:100%">${bars.join('')}</svg>`;

  const url = absoluteUrl('/receipt/', { r: b64e(state) });
  $('#shareUrl').value = url;
  window.__lastShareUrl = url;
  window.__receipt = {
    name,
    total: data.total,
    verdict: data.verdict,
    coupon: data.coupon,
    values: [...state.v],
    shareUrl: url,
  };

  const banner = $('#sharedBanner');
  if (showBannerText) {
    banner.textContent = showBannerText;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }

  $('#formView').classList.add('hidden');
  $('#resultView').classList.remove('hidden');
  $('#resultView').classList.remove('result');
  void $('#resultView').offsetWidth;
  $('#resultView').classList.add('result');

  saveRecent({
    app: 'receipt',
    title: `${name}님의 2026 영수증`,
    sub: `합계 ₩${fmtNum(data.total)} · ${data.coupon}`,
    url,
  });

  renderCard(data, name).catch((err) => console.error('카드 생성 실패', err));
  history.replaceState(null, '', url);
  window.__receiptReady = true;
}

/* ---------------------------------------------------------------
   Canvas 카드 (1080×1920)
   --------------------------------------------------------------- */
function drawPaperBg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#170c31');
  g.addColorStop(0.55, '#24123f');
  g.addColorStop(1, '#120a24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(140, 120, 10, 140, 120, 600);
  glow.addColorStop(0, 'rgba(110,243,182,.24)');
  glow.addColorStop(1, 'rgba(110,243,182,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W - 80, H - 200, 20, W - 80, H - 200, 620);
  glow2.addColorStop(0, 'rgba(255,123,169,.2)');
  glow2.addColorStop(1, 'rgba(255,123,169,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);
}

function drawBarcode(ctx, x, y, w, h, seed) {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.fillStyle = '#191919';
  let cx = x;
  while (cx < x + w) {
    const bw = 2 + Math.floor(rand() * 7);
    ctx.fillRect(cx, y, Math.min(bw, x + w - cx), h);
    cx += bw + 2 + Math.floor(rand() * 7);
  }
  ctx.restore();
}

async function renderCard(data, name) {
  const W = 1080;
  const H = 1920;
  const dataUrl = await makeCard({
    app: 'receipt',
    width: W,
    height: H,
    draw: (ctx) => {
      drawPaperBg(ctx, W, H);

      // 종이
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.55)';
      ctx.shadowBlur = 50;
      ctx.shadowOffsetY = 24;
      roundRect(ctx, 56, 56, W - 112, H - 112, 10);
      ctx.fillStyle = '#FDFAF2';
      ctx.fill();
      ctx.restore();

      const L = 110;
      const R = W - 110;
      const mid = W / 2;
      ctx.textBaseline = 'alphabetic';

      ctx.textAlign = 'center';
      setFont(ctx, 24, 600, MONO_FONT);
      ctx.fillStyle = '#8a8a8a';
      ctx.fillText('2 0 2 6   Y E A R - E N D   R E C E I P T', mid, 118);

      setFont(ctx, 62, 800);
      ctx.fillStyle = '#151515';
      ctx.fillText('올해의 내 영수증', mid, 188);

      ctx.textAlign = 'left';
      setFont(ctx, 26, 500, MONO_FONT);
      ctx.fillStyle = '#3c3c3c';
      ctx.fillText(`고객  ${name}`, L, 252);
      ctx.textAlign = 'right';
      ctx.fillText('발행  2026.12.31', R, 252);

      const dash = (yy) => {
        ctx.strokeStyle = '#b9b3a6';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(L, yy);
        ctx.lineTo(R, yy);
        ctx.stroke();
        ctx.setLineDash([]);
      };
      dash(286);

      // 항목
      const itemTop = 330;
      const itemH = 100;
      data.rows.forEach((row, idx) => {
        const yy = itemTop + idx * itemH;
        setFont(ctx, 30, 700, MONO_FONT);
        ctx.fillStyle = '#191919';
        ctx.textAlign = 'left';
        ctx.fillText(row.label, L, yy);
        const nameW = ctx.measureText(row.label).width;

        setFont(ctx, 30, 700, MONO_FONT);
        ctx.textAlign = 'right';
        ctx.fillText(fmtNum(row.amount), R, yy);
        const amtW = ctx.measureText(fmtNum(row.amount)).width;

        ctx.strokeStyle = '#c9c3b4';
        ctx.lineWidth = 2;
        ctx.setLineDash([2, 7]);
        ctx.beginPath();
        ctx.moveTo(L + nameW + 14, yy - 9);
        ctx.lineTo(R - amtW - 14, yy - 9);
        ctx.stroke();
        ctx.setLineDash([]);

        setFont(ctx, 19, 500);
        ctx.fillStyle = '#6d675c';
        ctx.textAlign = 'left';
        wrapLines(ctx, `└ ${row.note}`, R - L - 10).slice(0, 2).forEach((line, li) => {
          ctx.fillText(line, L, yy + 33 + li * 25);
        });
      });

      const afterItems = itemTop + data.rows.length * itemH + 8;
      dash(afterItems);

      // 합계
      let y = afterItems + 52;
      setFont(ctx, 28, 500, MONO_FONT);
      ctx.fillStyle = '#57574f';
      ctx.textAlign = 'left';
      ctx.fillText('합계', L, y);
      setFont(ctx, 19, 500);
      ctx.fillText('2026 총지출', L, y + 30);
      setFont(ctx, 56, 800);
      ctx.fillStyle = '#151515';
      ctx.textAlign = 'right';
      ctx.fillText(`₩ ${fmtNum(data.total)}`, R, y + 18);

      // 총평
      const vY = y + 104;
      roundRect(ctx, L, vY, R - L, 150, 8);
      ctx.fillStyle = '#F3EDDF';
      ctx.fill();
      ctx.strokeStyle = '#ddd6c8';
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 18, 700, MONO_FONT);
      ctx.fillStyle = '#8a8375';
      ctx.textAlign = 'left';
      ctx.fillText('2 0 2 6   올 해 의   한 줄   총 평', L + 24, vY + 34);
      setFont(ctx, 27, 700);
      ctx.fillStyle = '#232323';
      wrapLines(ctx, data.verdict, R - L - 48).slice(0, 3).forEach((line, i) => {
        ctx.fillText(line, L + 24, vY + 74 + i * 34);
      });

      // 쿠폰
      const cY = vY + 178;
      const cpH = 148;
      ctx.setLineDash([9, 8]);
      ctx.strokeStyle = '#a99f8b';
      ctx.lineWidth = 3;
      roundRect(ctx, L, cY, R - L, cpH, 8);
      ctx.stroke();
      ctx.setLineDash([]);
      setFont(ctx, 18, 700, MONO_FONT);
      ctx.fillStyle = '#8a8375';
      ctx.fillText('내 년 행 운 쿠 폰', L + 24, cY + 32);
      setFont(ctx, 40, 800);
      ctx.fillStyle = '#191919';
      ctx.fillText(data.coupon, L + 24, cY + 80);
      setFont(ctx, 18, 500, MONO_FONT);
      ctx.fillStyle = '#8a8375';
      ctx.fillText('유효기간 2027.12.31까지 · 1인 1매', L + 24, cY + 122);

      // 도장
      ctx.save();
      ctx.translate(R - 76, cY + 42);
      ctx.rotate(-0.22);
      ctx.strokeStyle = 'rgba(201,72,60,.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      setFont(ctx, 17, 800, MONO_FONT);
      ctx.fillStyle = 'rgba(201,72,60,.82)';
      ctx.textAlign = 'center';
      ctx.fillText('2026', 0, -4);
      ctx.fillText('결산', 0, 17);
      ctx.restore();

      // 바코드
      const bY = cY + 196;
      drawBarcode(ctx, mid - 210, bY, 420, 60, data.seed);
      setFont(ctx, 19, 500, MONO_FONT);
      ctx.fillStyle = '#7f7a6f';
      ctx.textAlign = 'center';
      ctx.fillText(data.no.replace('NO. ', ''), mid, bY + 86);

      const fY = bY + 132;
      ctx.strokeStyle = '#e2dccd';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(L, fY);
      ctx.lineTo(R, fY);
      ctx.stroke();
      ctx.setLineDash([]);
      setFont(ctx, 18, 500, MONO_FONT);
      ctx.fillStyle = '#9a9488';
      ctx.fillText('이 영수증은 재미로 발행되었습니다 · 바이럴 놀이터', mid, fY + 34);
    },
  });
  return dataUrl;
}

/* ---------------------------------------------------------------
   이벤트
   --------------------------------------------------------------- */
$('#makeReceipt').addEventListener('click', () => {
  state.name = $('#nickname').value.trim().slice(0, 12);
  renderResult();
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

$('#randomFill').addEventListener('click', () => {
  state.v = ITEMS.map(() => 8 + Math.floor(Math.random() * 88));
  $$('#sliders input[type=range]').forEach((input, i) => {
    input.value = state.v[i];
    input.dispatchEvent(new Event('input'));
  });
  toast('랜덤으로 채웠어요. 마음에 안 들면 다시!');
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl) {
      const data = compute(state);
      await renderCard(data, state.name || '이름 없는 소비자');
    }
    downloadCard(`2026-영수증-${(state.name || '나').replace(/\s/g, '')}.png`);
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyShare() {
  const url = $('#shareUrl').value || absoluteUrl('/receipt/', { r: b64e(state) });
  const ok = await copyText(url);
  toast(ok ? '링크를 복사했어요. 친구에게 붙여넣기!' : '복사가 막혔어요. 주소창의 링크를 길게 눌러 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyLink').addEventListener('click', copyShare);
$('#copyLink2').addEventListener('click', copyShare);

$('#againBtn').addEventListener('click', () => {
  $('#resultView').classList.add('hidden');
  $('#formView').classList.remove('hidden');
  history.replaceState(null, '', location.pathname);
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------------------------------------------------------------
   부팅: 공유 링크 복원
   --------------------------------------------------------------- */
function boot() {
  renderSliders();
  const params = new URLSearchParams(location.search);
  const r = params.get('r');
  if (r) {
    try {
      const parsed = b64d(r);
      if (parsed && Array.isArray(parsed.v)) {
        state.name = String(parsed.n || parsed.name || '').slice(0, 12);
        state.v = ITEMS.map((it, i) => Math.max(0, Math.min(100, Number(parsed.v[i]) || 0)));
        $('#nickname').value = state.name;
        $$('#sliders input[type=range]').forEach((input, i) => {
          input.value = state.v[i];
          input.dispatchEvent(new Event('input'));
        });
        renderResult('');
        renderCard(compute(state), state.name || '이름 없는 소비자').catch(() => {});
        return;
      }
    } catch (err) {
      console.warn('공유 링크 해석 실패', err);
      toast('링크를 읽지 못했어요. 새로 뽑아 볼까요?', 'warn');
    }
  }
  const hasRecent = getRecent().some((it) => it.app === 'receipt');
  if (hasRecent) {
    /* 최근 기록이 있어도 입력 화면에서 시작 */
  }
  window.__receiptReady = true;
}

boot();
