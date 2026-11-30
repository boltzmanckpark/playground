/* 바이럴 놀이터 — 도전장 & 승패 배틀 공통 모듈
   - ?challenge=Base64(UTF-8) 링크 해석/생성
   - 상위 % 보간 (Human Benchmark·쿠쿠쿠베 공개 분포 기반)
   - WIN / LOSE / TIE 판정
   - 승패 배틀 결과 카드 PNG (Canvas 1080×1350)
*/
import {
  b64e, b64d, absoluteUrl, makeCard, roundRect, setFont, wrapLines,
  CARD_FONT, mulberry32, hashStr, fmtNum,
} from './core.js';

/* =============================================================
   1. 상위 % (백분위)
   table: [{ v, top }]  v 오름차순, top = 그 기록을 낸 사람의 상위 %
   ============================================================= */
export function topPercent(table, value) {
  if (!Number.isFinite(value)) return null;
  const rows = [...table].sort((a, b) => a.v - b.v);
  if (value <= rows[0].v) return rows[0].top;
  if (value >= rows[rows.length - 1].v) return rows[rows.length - 1].top;
  for (let i = 0; i < rows.length - 1; i += 1) {
    const a = rows[i];
    const b = rows[i + 1];
    if (value >= a.v && value <= b.v) {
      const t = (value - a.v) / (b.v - a.v || 1);
      return a.top + (b.top - a.top) * t;
    }
  }
  return rows[rows.length - 1].top;
}

export function topText(pct) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return '';
  const p = Math.max(0.1, Math.min(99, pct));
  if (p < 1) return `상위 ${p.toFixed(1)}%`;
  return `상위 ${Math.round(p)}%`;
}

/* =============================================================
   2. 도전장 링크
   payload = { k, n, s, l, p }  앱키 / 도전자 이름 / 점수 / 라벨 / 상위%
   ============================================================= */
export function makeChallengeUrl(path, payload) {
  return absoluteUrl(path, {
    challenge: b64e({
      v: 1,
      k: payload.k,
      n: String(payload.n || '친구').slice(0, 10),
      s: payload.s,
      l: String(payload.l || '').slice(0, 48),
      p: Number.isFinite(payload.p) ? Math.round(payload.p * 10) / 10 : null,
      x: payload.x === undefined ? null : payload.x,
      t: Date.now(),
    }),
  });
}

export function readChallenge(params, appKey) {
  const raw = params.get('challenge');
  if (!raw) return null;
  try {
    const o = b64d(raw);
    if (!o || typeof o.s !== 'number' || !Number.isFinite(o.s)) return null;
    if (o.k && appKey && o.k !== appKey) return null;
    return {
      n: String(o.n || '친구').slice(0, 10),
      s: Number(o.s),
      l: String(o.l || '').slice(0, 48),
      p: typeof o.p === 'number' ? o.p : null,
      x: o.x === undefined ? null : o.x,
      at: Number(o.t) || 0,
    };
  } catch (e) {
    return null;
  }
}

/* 배너: "🔥 지훈님의 기록: 231ms (상위 12%) — 이 기록에 도전!" */
export function renderChallengeBanner(el, ch, { valueText, metricLabel = '기록', sub }) {
  if (!el) return;
  if (!ch) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  const top = ch.p ? ` (${topText(ch.p)})` : '';
  el.classList.remove('hidden');
  el.innerHTML = `
    <span class="challenge-banner__fire" aria-hidden="true">🔥</span>
    <span class="challenge-banner__body">
      <b class="challenge-banner__title">${esc(ch.n)}님의 기록: ${esc(valueText)}${top} — 이 기록에 도전!</b>
      <span class="challenge-banner__sub">${esc(sub || `${metricLabel} 배틀 · 이기면 승리 카드가 나옵니다`)}</span>
    </span>`;
}

export function challengeShareText(ch, valueText, appTitle) {
  const top = ch.p ? ` (${topText(ch.p)})` : '';
  return `${appTitle} — ${ch.n}님의 기록 ${valueText}${top}에 도전!`;
}

/* =============================================================
   3. 승패 판정
   ============================================================= */
export function judge(mine, theirs, { lowerBetter = false, unit = '' } = {}) {
  if (theirs === null || theirs === undefined || !Number.isFinite(Number(theirs))) return null;
  const t = Number(theirs);
  const m = Number(mine);
  const diff = lowerBetter ? t - m : m - t; // 양수면 내가 이김
  const abs = Math.abs(diff);
  const pretty = `${fmtNum(abs)}${unit}`;
  if (Math.abs(diff) < (lowerBetter ? 0.5 : 0.0001)) {
    return { result: 'tie', diff: 0, diffText: '완전 동점 — 같이 승리 카드 받으세요', head: 'TIE' };
  }
  if (diff > 0) {
    return {
      result: 'win', diff, head: 'WIN',
      diffText: lowerBetter ? `${pretty} 더 빠르게 해냈어요` : `${pretty} 더 높아요`,
    };
  }
  return {
    result: 'lose', diff, head: 'LOSE',
    diffText: lowerBetter ? `${pretty} 느렸어요 — 한 번 더` : `${pretty} 부족해요 — 한 번 더`,
  };
}

/* =============================================================
   4. 결과 카드 (1080×1350)
   ============================================================= */
const RESULT_STYLE = {
  win: { color: '#3DDC97', title: '승리' },
  lose: { color: '#FF6B8A', title: '패배' },
  tie: { color: '#FFC542', title: '무승부' },
};

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * makeResultCard({
 *   app, emoji, accent, title, valueText, caption, top, grade,
 *   comparison: [{ k, v, me? }, { k, v }] | null,
 *   verdict: { result, head, diffText } | null,
 *   line, name, badge
 * })
 */
export async function makeResultCard(o) {
  const W = 1080;
  const H = 1350;
  return makeCard({
    app: o.app,
    width: W,
    height: H,
    draw: (ctx) => {
      const accent = o.accent || '#B49CFF';
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#140b2c');
      g.addColorStop(0.55, '#1b0f3a');
      g.addColorStop(1, '#0c0720');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W / 2, 300, 20, W / 2, 300, 620);
      glow.addColorStop(0, hexA(accent, 0.32));
      glow.addColorStop(1, hexA(accent, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      const rand = mulberry32(hashStr(`${o.app}${o.valueText}${o.name || ''}`));
      ctx.save();
      for (let i = 0; i < 16; i += 1) {
        ctx.globalAlpha = 0.05 + rand() * 0.07;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(rand() * W, rand() * H, 10 + rand() * 46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      // 헤더
      setFont(ctx, 44, 900);
      ctx.fillStyle = '#fff';
      ctx.fillText(o.emoji || '✨', 80, 130);
      setFont(ctx, 26, 800);
      ctx.fillStyle = hexA(accent, 0.95);
      ctx.fillText('바이럴 놀이터', 146, 112);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      setFont(ctx, 22, 700);
      ctx.fillText(o.title, 146, 148);

      // 상위 % 배지
      if (o.top) {
        const label = typeof o.top === 'string' ? o.top : topText(o.top);
        setFont(ctx, 24, 900);
        const tw = ctx.measureText(label).width;
        roundRect(ctx, W - 80 - tw - 56, 84, tw + 56, 54, 27);
        ctx.fillStyle = hexA(accent, 0.2);
        ctx.fill();
        ctx.strokeStyle = hexA(accent, 0.55);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.textAlign = 'center';
        ctx.fillText(label, W - 80 - (tw + 56) / 2, 121);
      }

      const hasCompare = !!(o.comparison && o.comparison.length === 2);
      if (!hasCompare) {
        ctx.save();
        ctx.globalAlpha = 0.07;
        ctx.textAlign = 'center';
        setFont(ctx, 380, 900);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(o.emoji || '✨', W / 2, H - 210);
        ctx.restore();
      }

      // 큰 기록
      const valueY = hasCompare ? 360 : 424;
      ctx.textAlign = 'center';
      const bigSize = o.valueText.length > 9 ? 118 : o.valueText.length > 6 ? 150 : 186;
      setFont(ctx, bigSize, 900);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(o.valueText, W / 2, valueY);
      setFont(ctx, 28, 800);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillText(o.caption || '', W / 2, valueY + 52);

      let y = valueY + 110;
      // 승패 배지
      if (o.verdict) {
        const st = RESULT_STYLE[o.verdict.result] || RESULT_STYLE.tie;
        roundRect(ctx, W / 2 - 210, y, 420, 104, 52);
        ctx.fillStyle = hexA(st.color, 0.18);
        ctx.fill();
        ctx.strokeStyle = hexA(st.color, 0.7);
        ctx.lineWidth = 3;
        ctx.stroke();
        setFont(ctx, 50, 900);
        ctx.fillStyle = st.color;
        ctx.fillText(`${o.verdict.head}`, W / 2, y + 70);
        setFont(ctx, 27, 800);
        ctx.fillStyle = 'rgba(255,255,255,.78)';
        ctx.fillText(o.verdict.diffText, W / 2, y + 152);

        if (o.grade) {
          setFont(ctx, 30, 900);
          ctx.fillStyle = accent;
          ctx.fillText(o.grade, W / 2, y + 200);
        }
        y += 250;
      } else if (o.grade) {
        roundRect(ctx, W / 2 - 230, y, 460, 76, 38);
        ctx.fillStyle = hexA(accent, 0.18);
        ctx.fill();
        ctx.strokeStyle = hexA(accent, 0.6);
        ctx.lineWidth = 2;
        ctx.stroke();
        setFont(ctx, 34, 900);
        ctx.fillStyle = accent;
        ctx.fillText(o.grade, W / 2, y + 52);
        y += 116;
      }

      // 비교 박스
      if (o.comparison && o.comparison.length === 2) {
        const bw = 420;
        const gap = 64;
        const x0 = W / 2 - bw - gap / 2;
        const x1 = W / 2 + gap / 2;
        o.comparison.forEach((it, i) => {
          const x = i === 0 ? x0 : x1;
          roundRect(ctx, x, y, bw, 172, 26);
          ctx.fillStyle = it.me ? hexA(accent, 0.14) : 'rgba(255,255,255,.055)';
          ctx.fill();
          ctx.strokeStyle = it.me ? hexA(accent, 0.5) : 'rgba(255,255,255,.14)';
          ctx.lineWidth = 2;
          ctx.stroke();
          setFont(ctx, 23, 800);
          ctx.fillStyle = 'rgba(255,255,255,.62)';
          ctx.fillText(it.k, x + bw / 2, y + 52);
          setFont(ctx, 56, 900);
          ctx.fillStyle = it.me ? '#ffffff' : 'rgba(255,255,255,.86)';
          ctx.fillText(it.v, x + bw / 2, y + 128);
        });
        setFont(ctx, 26, 900);
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillText('VS', W / 2, y + 100);
        y += 208;
      }

      // 한 줄 코멘트
      if (o.line) {
        roundRect(ctx, 80, y, W - 160, 150, 24);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.1)';
        ctx.lineWidth = 2;
        ctx.stroke();
        setFont(ctx, 24, 900);
        ctx.textAlign = 'left';
        ctx.fillStyle = accent;
        ctx.fillText(o.name ? `${o.name}님의 한 줄` : '한 줄 코멘트', 112, y + 44);
        setFont(ctx, 27, 600);
        ctx.fillStyle = 'rgba(255,255,255,.88)';
        wrapLines(ctx, o.line, W - 230).slice(0, 2).forEach((ln, i) => {
          ctx.fillText(ln, 112, y + 84 + i * 36);
        });
        y += 172;
      }

      if (!hasCompare && y < H - 330) {
        roundRect(ctx, 80, y, W - 160, 152, 24);
        ctx.setLineDash([10, 9]);
        ctx.strokeStyle = hexA(accent, 0.45);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        setFont(ctx, 26, 900);
        ctx.fillStyle = accent;
        ctx.fillText('🔥 이 기록으로 도전장을 보내면', W / 2, y + 50);
        setFont(ctx, 23, 700);
        ctx.fillStyle = 'rgba(255,255,255,.72)';
        const tip = wrapLines(ctx, '친구가 도전했을 때 WIN / LOSE가 찍힌 카드가 나옵니다', W - 260);
        tip.slice(0, 2).forEach((ln, i) => ctx.fillText(ln, W / 2, y + 90 + i * 32));
      }

      setFont(ctx, 21, 600);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,.34)';
      ctx.fillText(`${o.footer || '바이럴 놀이터 · 서버 없이 브라우저에서만'}`, W / 2, H - 44);
    },
  });
}

/* 이름 입력값 정리 */
export function readName(input, fallback = '나') {
  const v = (input && input.value ? input.value : '').trim().replace(/\s+/g, ' ').slice(0, 10);
  return v || fallback;
}

/* 도전장 공유 박스 채우기 */
export function fillShare(input, url) {
  if (input) input.value = url;
  window.__lastShareUrl = url;
}
