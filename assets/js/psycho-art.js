/* 바이럴 놀이터 — 심리테스트 아트 (외부 의존성 0)
   · emblemSvg(): 테스트 × 유형별 엠블럼 SVG (모티프 18종 × 시질 8종 × 테마 컬러)
   · pageFrameSvg(): 페이지 배경 장식
   · canvasFrame(): PNG 카드용 배경 장식 (Canvas 2D)
   모든 좌표계는 0~100 viewBox 기준. */

/* ---------- 색 ---------- */
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}
export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function typeAccent(test, typeKey) {
  const t = test.types[typeKey];
  if (t && t.swatch) return t.swatch;
  const r = (hashStr(`${test.slug}:${typeKey}`) % 1000) / 1000;
  return mix(test.theme.accent, test.theme.accent2, 0.12 + r * 0.55);
}

/* ---------- 모티프 (0~100 중앙 정렬) ---------- */
const MOTIFS = {
  heart: (m, a) => `
    <path d="M50 86C20 65 8 48 8 33C8 19 19 9 32 9C41 9 47 14 50 21C53 14 59 9 68 9C81 9 92 19 92 33C92 48 80 65 50 86Z" fill="${m}"/>
    <path d="M33 27c-4 1-7 5-7 10" stroke="${a}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".75"/>`,
  sun: (m, a) => {
    let rays = '';
    for (let i = 0; i < 12; i += 1) {
      const ang = (i * Math.PI) / 6;
      const x1 = 50 + Math.cos(ang) * 27;
      const y1 = 50 + Math.sin(ang) * 27;
      const x2 = 50 + Math.cos(ang) * 39;
      const y2 = 50 + Math.sin(ang) * 39;
      rays += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${a}" stroke-width="4" stroke-linecap="round"/>`;
    }
    return `<circle cx="50" cy="50" r="21" fill="${m}"/>${rays}<circle cx="50" cy="50" r="10" fill="${a}" opacity=".55"/>`;
  },
  feather: (m, a) => `
    <path d="M26 92C36 66 54 30 82 8C70 38 58 68 40 94Z" fill="${m}"/>
    <path d="M26 92C40 66 58 40 80 16" stroke="${a}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
    <path d="M46 62l16 4M52 50l16 3M58 38l14 2" stroke="${a}" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>`,
  bolt: (m, a) => `
    <path d="M58 4L20 56H42L32 96L76 40H53Z" fill="${m}"/>
    <path d="M52 22L34 50H46L40 74L58 48H46Z" fill="${a}" opacity=".35"/>`,
  eye: (m, a) => `
    <path d="M4 50C20 26 80 26 96 50C80 74 20 74 4 50Z" fill="${m}"/>
    <circle cx="50" cy="50" r="16" fill="${a}"/>
    <circle cx="50" cy="50" r="7" fill="${m}"/>
    <circle cx="55" cy="45" r="3" fill="#fff" opacity=".9"/>`,
  moon: (m, a, bg) => `
    <circle cx="50" cy="50" r="38" fill="${m}"/>
    <circle cx="70" cy="42" r="33" fill="${bg || '#1a1230'}"/>
    <circle cx="30" cy="40" r="3.4" fill="${a}" opacity=".55"/>
    <circle cx="78" cy="30" r="3" fill="${a}" opacity=".8"/>`,
  shield: (m, a) => `
    <path d="M50 4L90 19V52C90 74 71 89 50 97C29 89 10 74 10 52V19Z" fill="${m}"/>
    <path d="M50 24L72 33V52C72 64 62 73 50 79C38 73 28 64 28 52V33Z" fill="${a}" opacity=".55"/>
    <path d="M50 40v26" stroke="${m}" stroke-width="5" stroke-linecap="round"/>`,
  spiral: (m, a) => {
    const pts = [];
    for (let i = 0; i <= 90; i += 1) {
      const t = (i / 90) * Math.PI * 4.4;
      const r = 3 + t * 3.1;
      pts.push(`${(50 + Math.cos(t) * r).toFixed(1)},${(50 + Math.sin(t) * r).toFixed(1)}`);
    }
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${m}" stroke-width="7" stroke-linecap="round"/>`;
  },
  gem: (m, a) => `
    <path d="M30 12H70L92 40L50 94L8 40Z" fill="${m}"/>
    <path d="M30 12L50 40L70 12M8 40H92M50 40V94" stroke="${a}" stroke-width="3" opacity=".8"/>
    <path d="M30 12H70L92 40H8Z" fill="${a}" opacity=".28"/>`,
  crown: (m, a) => `
    <path d="M8 28L28 52L50 16L72 52L92 28L84 82H16Z" fill="${m}"/>
    <circle cx="50" cy="58" r="6" fill="${a}"/>
    <circle cx="26" cy="66" r="4" fill="${a}" opacity=".8"/>
    <circle cx="74" cy="66" r="4" fill="${a}" opacity=".8"/>`,
  wave: (m, a) => `
    <path d="M4 40C18 24 32 24 46 40C60 56 74 56 96 36" stroke="${m}" stroke-width="8" fill="none" stroke-linecap="round"/>
    <path d="M4 62C18 46 32 46 46 62C60 78 74 78 96 58" stroke="${a}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/>`,
  key: (m, a) => `
    <circle cx="34" cy="34" r="20" fill="none" stroke="${m}" stroke-width="9"/>
    <circle cx="34" cy="34" r="6" fill="${a}"/>
    <path d="M47 47L86 86" stroke="${m}" stroke-width="9" stroke-linecap="round"/>
    <path d="M64 66L74 56M74 76L84 66" stroke="${m}" stroke-width="7" stroke-linecap="round"/>`,
  drop: (m, a) => `
    <path d="M50 6C50 6 20 44 20 62A30 30 0 0 0 80 62C80 44 50 6 50 6Z" fill="${m}"/>
    <ellipse cx="40" cy="62" rx="7" ry="11" fill="${a}" opacity=".6" transform="rotate(-18 40 62)"/>`,
  frame: (m, a) => `
    <rect x="12" y="12" width="76" height="76" rx="14" fill="none" stroke="${m}" stroke-width="7"/>
    <rect x="30" y="30" width="40" height="40" rx="8" fill="${a}" opacity=".55"/>
    <path d="M12 50H30M70 50H88M50 12V30M50 70V88" stroke="${m}" stroke-width="5" stroke-linecap="round"/>`,
  leaf: (m, a) => `
    <path d="M88 12C40 12 12 40 12 80C52 80 88 52 88 12Z" fill="${m}"/>
    <path d="M16 88C36 62 58 40 84 18" stroke="${a}" stroke-width="4" stroke-linecap="round" fill="none"/>`,
  compass: (m, a) => `
    <circle cx="50" cy="50" r="40" fill="none" stroke="${m}" stroke-width="7"/>
    <path d="M50 18L62 50L50 82L38 50Z" fill="${a}"/>
    <circle cx="50" cy="50" r="5" fill="${m}"/>
    <path d="M50 6v10M50 84v10M6 50h10M84 50h10" stroke="${m}" stroke-width="4" stroke-linecap="round"/>`,
  flame: (m, a) => `
    <path d="M50 4C62 24 82 34 82 58A32 32 0 0 1 18 58C18 42 30 34 36 20C40 32 46 36 50 40C54 30 50 18 50 4Z" fill="${m}"/>
    <path d="M50 46C58 58 66 62 66 72A16 16 0 0 1 34 72C34 64 44 58 50 46Z" fill="${a}" opacity=".8"/>`,
  star: (m, a) => `
    <path d="M50 4L60 38L94 48L60 58L50 92L40 58L6 48L40 38Z" fill="${m}"/>
    <circle cx="50" cy="48" r="8" fill="${a}"/>
    <path d="M78 16l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${a}" opacity=".9"/>`,
};

/* ---------- 시질(기하 장식) 0~7 ---------- */
function sigil(kind, a) {
  const o = 0.34;
  switch (kind % 8) {
    case 0:
      return [[14, 14], [86, 14], [14, 86], [86, 86]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${a}" opacity="${o}"/>`)
        .join('');
    case 1:
      return `<g stroke="${a}" stroke-width="2.4" opacity="${o}"><path d="M0 78L78 0M0 94L94 0M14 100L100 14"/></g>`;
    case 2:
      return `<g fill="none" stroke="${a}" stroke-width="2.6" opacity="${o}"><path d="M78 8a26 26 0 0 1 26 26"/><path d="M70 8a34 34 0 0 1 34 34"/><path d="M62 8a42 42 0 0 1 42 42"/></g>`;
    case 3:
      return `<ellipse cx="50" cy="50" rx="46" ry="26" fill="none" stroke="${a}" stroke-width="2.4" opacity="${o}" transform="rotate(-28 50 50)"/>`;
    case 4:
      return Array.from({ length: 8 }, (_, i) => {
        const ang = (i * Math.PI) / 4 + 0.2;
        const x1 = 50 + Math.cos(ang) * 44;
        const y1 = 50 + Math.sin(ang) * 44;
        const x2 = 50 + Math.cos(ang) * 50;
        const y2 = 50 + Math.sin(ang) * 50;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${a}" stroke-width="3" stroke-linecap="round" opacity="${o}"/>`;
      }).join('');
    case 5:
      return `<circle cx="50" cy="50" r="42" fill="none" stroke="${a}" stroke-width="2.4" opacity="${o}"/><circle cx="50" cy="50" r="47" fill="none" stroke="${a}" stroke-width="1.4" opacity="${o * 0.7}"/>`;
    case 6:
      return `<g stroke="${a}" stroke-width="3" fill="none" opacity="${o}" stroke-linecap="round"><path d="M20 86l12-10 12 10M56 86l12-10 12 10"/><path d="M20 70l12-10 12 10M56 70l12-10 12 10"/></g>`;
    default:
      return `<g fill="${a}" opacity="${o}">${[20, 50, 80]
        .map((y) => [20, 50, 80].map((x) => `<rect x="${x - 3}" y="${y - 3}" width="6" height="6" rx="1.5"/>`).join(''))
        .join('')}</g>`;
  }
}

let uidSeq = 0;
export function emblemSvg({ motif = 'star', sig = 0, bg1 = '#241B45', bg2 = '#0B0718', accent = '#B49CFF', size = 200, label = '' }) {
  const uid = `em${(uidSeq += 1)}`;
  const draw = MOTIFS[motif] || MOTIFS.star;
  const soft = mix(accent, '#ffffff', 0.55);
  const bgWarm = mix(bg2, accent, 0.3);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${label || motif}">
  <defs>
    <linearGradient id="${uid}bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/><stop offset="0.62" stop-color="${bgWarm}"/><stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="${uid}gl" cx="50%" cy="40%" r="62%">
      <stop offset="0" stop-color="${accent}" stop-opacity=".72"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <clipPath id="${uid}clip"><rect width="100" height="100" rx="24"/></clipPath>
  <g clip-path="url(#${uid}clip)">
    <rect width="100" height="100" fill="url(#${uid}bg)"/>
    <rect width="100" height="100" fill="url(#${uid}gl)"/>
    <circle cx="50" cy="50" r="34" fill="none" stroke="${accent}" stroke-width="1.2" opacity=".45"/>
    ${sigil(sig, accent)}
    <g>${draw(mix(soft, '#ffffff', 0.42), accent, bgWarm)}</g>
  </g>
  <rect x="0.6" y="0.6" width="98.8" height="98.8" rx="23.4" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="1.2"/>
</svg>`;
}

export function emblemFor(test, typeKey, size = 200) {
  const t = test.types[typeKey] || Object.values(test.types)[0];
  return emblemSvg({
    motif: t.motif,
    sig: t.sig || 0,
    bg1: test.theme.bg1,
    bg2: test.theme.bg3 || test.theme.bg2,
    accent: typeAccent(test, typeKey),
    size,
    label: t.name,
  });
}

/* ---------- 페이지 배경 장식 ---------- */
export function pageFrameSvg(kind, accent, accent2) {
  const a = accent;
  const b = accent2 || accent;
  const head = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">';
  const tail = '</svg>';
  let body = '';
  if (kind === 'hearts') {
    const hearts = [
      [110, 140, 26, -14], [300, 90, 15, 8], [520, 160, 20, -6], [760, 80, 12, 20], [940, 150, 22, -18], [1090, 90, 16, 10],
      [200, 620, 18, 12], [430, 700, 13, -8], [640, 660, 24, 6], [880, 720, 16, -14], [1060, 600, 14, 18],
    ];
    body = hearts.map(([x, y, s, r]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s / 26})" d="M0 12C-8 5 -13 0 -13 -6C-13 -11 -9 -14 -5 -14C-2 -14 0 -12 0 -10C0 -12 2 -14 5 -14C9 -14 13 -11 13 -6C13 0 8 5 0 12Z" fill="${a}" opacity=".12"/>`).join('');
  } else if (kind === 'grid') {
    let lines = '';
    for (let x = 0; x <= 1200; x += 60) lines += `<line x1="${x}" y1="0" x2="${x}" y2="800" stroke="${a}" stroke-width="1" opacity=".08"/>`;
    for (let y = 0; y <= 800; y += 60) lines += `<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="${a}" stroke-width="1" opacity=".08"/>`;
    body = `${lines}<path d="M40 40h80M40 40v80M1160 760h-80M1160 760v-80" stroke="${a}" stroke-width="3" opacity=".3" stroke-linecap="round"/>`;
  } else if (kind === 'coins') {
    body = Array.from({ length: 9 }, (_, i) => {
      const x = 90 + (i % 3) * 480 + (i > 5 ? 240 : 0);
      const y = 150 + Math.floor(i / 3) * 230;
      const r = 40 + (i % 3) * 16;
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${i % 2 ? b : a}" stroke-width="2.4" opacity=".16"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="${i % 2 ? a : b}" stroke-width="1.6" opacity=".12"/>`;
    }).join('');
  } else if (kind === 'aurora') {
    body = `<ellipse cx="180" cy="120" rx="380" ry="220" fill="${a}" opacity=".14"/><ellipse cx="980" cy="200" rx="420" ry="240" fill="${b}" opacity=".12"/><ellipse cx="600" cy="760" rx="520" ry="240" fill="${a}" opacity=".1"/>`;
  } else if (kind === 'bubbles') {
    const bubbles = [[120, 120, 120, 46], [700, 90, 170, 54], [980, 300, 140, 48], [200, 560, 150, 50], [760, 660, 190, 56]];
    body = bubbles.map(([x, y, w, h], i) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="none" stroke="${i % 2 ? b : a}" stroke-width="2.6" opacity=".16"/><path d="M${x + w * 0.2} ${y + h} L${x + w * 0.14} ${y + h + 18} L${x + w * 0.34} ${y + h}" fill="none" stroke="${i % 2 ? b : a}" stroke-width="2.6" opacity=".16"/>`).join('');
  } else if (kind === 'island') {
    body = `<circle cx="960" cy="150" r="70" fill="${b}" opacity=".2"/>
      <path d="M-20 640 q120 -60 240 0 t240 0 t240 0 t240 0 t240 0 V800 H-20 Z" fill="${a}" opacity=".1"/>
      <path d="M-20 700 q120 -50 240 0 t240 0 t240 0 t240 0 t240 0 V800 H-20 Z" fill="${a}" opacity=".14"/>
      <path d="M150 620 q10 -70 40 -96 q-6 40 10 60 q26 -50 60 -60 q-30 44 -30 96 Z" fill="${a}" opacity=".12"/>`;
  } else {
    body = Array.from({ length: 26 }, (_, i) => {
      const x = (i * 157) % 1180 + 10;
      const y = (i * 233) % 780 + 10;
      const s = 2 + (i % 3) * 1.6;
      return `<path d="M${x} ${y - s * 3}L${x + s} ${y - s}L${x + s * 3} ${y}L${x + s} ${y + s}L${x} ${y + s * 3}L${x - s} ${y + s}L${x - s * 3} ${y}L${x - s} ${y - s}Z" fill="${i % 3 ? a : b}" opacity="${0.1 + (i % 4) * 0.04}"/>`;
    }).join('');
  }
  return head + body + tail;
}

/* ---------- 캔버스 배경 장식 ---------- */
export function canvasFrame(ctx, kind, W, H, accent, accent2) {
  const a = accent;
  const b = accent2 || accent;
  ctx.save();
  if (kind === 'hearts') {
    ctx.globalAlpha = 0.14;
    [[90, 160], [W - 120, 210], [W / 2, 120], [120, H - 260], [W - 110, H - 330], [W / 2, H - 120]].forEach(([x, y], i) => {
      ctx.fillStyle = i % 2 ? b : a;
      ctx.beginPath();
      ctx.arc(x - 9, y - 4, 9, 0, Math.PI * 2);
      ctx.arc(x + 9, y - 4, 9, 0, Math.PI * 2);
      ctx.moveTo(x - 18, y + 2);
      ctx.lineTo(x, y + 22);
      ctx.lineTo(x + 18, y + 2);
      ctx.fill();
    });
  } else if (kind === 'grid') {
    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = a;
    ctx.lineWidth = 1.5;
    for (let x = 0; x < W; x += 90) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
  } else if (kind === 'coins') {
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 2;
    [[120, 200, 70], [W - 140, 320, 92], [W / 2, H - 180, 120]].forEach(([x, y, r], i) => {
      ctx.strokeStyle = i % 2 ? b : a;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    });
  } else if (kind === 'aurora') {
    const g1 = ctx.createRadialGradient(W * 0.2, H * 0.1, 20, W * 0.2, H * 0.1, W * 0.6);
    g1.addColorStop(0, `${a}55`);
    g1.addColorStop(1, `${a}00`);
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);
    const g2 = ctx.createRadialGradient(W * 0.9, H * 0.35, 20, W * 0.9, H * 0.35, W * 0.7);
    g2.addColorStop(0, `${b}44`);
    g2.addColorStop(1, `${b}00`);
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  } else if (kind === 'bubbles') {
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 3;
    [[70, 150, 230, 84], [W - 340, 120, 280, 96], [110, H - 300, 260, 88]].forEach(([x, y, w, h], i) => {
      ctx.strokeStyle = i % 2 ? b : a;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2) : ctx.rect(x, y, w, h);
      ctx.stroke();
    });
  } else if (kind === 'island') {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = b;
    ctx.beginPath();
    ctx.arc(W - 150, 210, 90, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = a;
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      for (let x = -40; x < W + 40; x += 12) {
        const y = H - 300 + i * 58 + Math.sin((x + i * 30) / 70) * 12;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else {
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 34; i += 1) {
      const x = (i * 211) % W;
      const y = (i * 307) % H;
      const s = 3 + (i % 4) * 2;
      ctx.fillStyle = i % 3 ? a : b;
      ctx.beginPath();
      ctx.moveTo(x, y - s * 3);
      ctx.lineTo(x + s, y - s);
      ctx.lineTo(x + s * 3, y);
      ctx.lineTo(x + s, y + s);
      ctx.lineTo(x, y + s * 3);
      ctx.lineTo(x - s, y + s);
      ctx.lineTo(x - s * 3, y);
      ctx.lineTo(x - s, y - s);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
