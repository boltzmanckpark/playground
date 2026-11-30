import {
  $, $$, loadApp, b64e, b64d, absoluteUrl, copyText, toast, saveRecent,
  makeCard, downloadCard, roundRect, setFont, wrapLines, svgToImage, hashStr,
} from '../assets/js/core.js';

loadApp('personality');

/* ---------------------------------------------------------------
   8가지 유형
   --------------------------------------------------------------- */
const TYPES = {
  WOLF: {
    name: '새벽 과몰입 늑대', tagline: '낮에는 얌전, 밤에는 무한 동력',
    one: '당신의 하루는 밤 11시에 시작됩니다. 낮의 조용함은 충전 중이었을 뿐.',
    features: [
      '“그냥 하나만 더”가 새벽 4시가 됩니다',
      '관심 생기면 3일 만에 준전문가가 됩니다',
      '낮에는 말이 없는데 밤엔 갑자기 다정해집니다',
      '감정은 잘 말 안 하지만 다 기억하고 있습니다',
    ],
    best: 'OWL', worst: 'BEAVER',
    art: 'wolf',
    colors: { bg1: '#33295f', bg2: '#140e2b', fur: '#aab6d8', fur2: '#7f8cb0', accent: '#c8b8ff', glow: 'rgba(150,130,255,.4)' },
  },
  CAT: {
    name: '츤데레 고양이', tagline: '무관심한 척 다 챙겨줌',
    one: '좋아한다고 말은 안 하지만 밥은 챙겨줍니다. 그게 사랑입니다.',
    features: [
      '“알아서 해” 하면서 다 준비해 둡니다',
      '혼자만의 시간이 없으면 방전됩니다',
      '칭찬은 어색한데 한 번 들으면 오래 기억합니다',
      '싫은 사람에게는 3초 만에 무관심해집니다',
    ],
    best: 'GOLDEN', worst: 'PEACOCK',
    art: 'cat',
    colors: { bg1: '#43243f', bg2: '#1d1024', fur: '#ffd3e0', fur2: '#ffa9c6', accent: '#ff9dbb', glow: 'rgba(255,123,169,.38)' },
  },
  HEDGEHOG: {
    name: '방어형 고슴도치', tagline: '먼저 튕기고 나중에 혼자 아파함',
    one: '가시는 상처받기 싫어서 세운 것이지, 미워서 세운 게 아닙니다.',
    features: [
      '상처받기 전에 먼저 거리를 둡니다',
      '속마음은 3일 뒤에야 말합니다',
      '칭찬받으면 어색해서 딴소리를 합니다',
      '한 번 마음을 열면 끝까지 갑니다',
    ],
    best: 'GOLDEN', worst: 'WOLF',
    art: 'hedgehog',
    colors: { bg1: '#3a2f1c', bg2: '#1a1409', fur: '#d3ab7f', fur2: '#a98358', accent: '#ffc542', glow: 'rgba(255,197,66,.32)' },
  },
  GOLDEN: {
    name: '모두의 리트리버', tagline: '단톡방 감정 쓰레기통',
    one: '당신이 “괜찮아?”라고 묻는 동안, 아무도 당신에게 묻지 않았을지도.',
    features: [
      '“괜찮아?”를 제일 먼저 물어봅니다',
      '거절을 못 해서 일이 자꾸 늘어납니다',
      '기분이 나빠도 티를 잘 못 냅니다',
      '사람이 많은 곳에서 충전됩니다',
    ],
    best: 'HEDGEHOG', worst: 'CAT',
    art: 'golden',
    colors: { bg1: '#40300f', bg2: '#1d1407', fur: '#f7cd80', fur2: '#e6a94c', accent: '#ffd98e', glow: 'rgba(255,200,90,.34)' },
  },
  OWL: {
    name: '밤의 사색가 부엉이', tagline: '생각이 말보다 3배 빠름',
    one: '머릿속에서는 이미 결론까지 갔는데, 입은 아직 첫 문장을 고르는 중.',
    features: [
      '혼자 생각하다 결론까지 혼자 냅니다',
      '새벽 감성으로 긴 글을 씁니다',
      '계획은 많은데 실행은 내일로 갑니다',
      '관찰력이 남들보다 한 수 위입니다',
    ],
    best: 'WOLF', worst: 'PEACOCK',
    art: 'owl',
    colors: { bg1: '#1e2f42', bg2: '#0b1420', fur: '#a7bed6', fur2: '#748ba3', accent: '#6cc8ff', glow: 'rgba(108,200,255,.34)' },
  },
  BEAVER: {
    name: '계획표 비버', tagline: '일단 체크리스트부터',
    one: '당신의 인생은 이미 스프레드시트 3개에 정리되어 있습니다.',
    features: [
      '여행 전에 엑셀부터 만듭니다',
      '예측 못 한 일에 유독 약합니다',
      '남의 일도 대신 정리해 줍니다',
      '일을 시작하면 끝을 봅니다',
    ],
    best: 'CAT', worst: 'SLOTH',
    art: 'beaver',
    colors: { bg1: '#33241a', bg2: '#170f08', fur: '#cf9264', fur2: '#a66a3f', accent: '#ffb07a', glow: 'rgba(255,160,100,.3)' },
  },
  PEACOCK: {
    name: '관종 공작', tagline: '분위기는 내가 만든다',
    one: '어색한 침묵을 참지 못해 결국 오늘의 MC가 되고 맙니다.',
    features: [
      '어색한 침묵을 3초 이상 못 견딥니다',
      '사진 100장 찍고 1장을 고릅니다',
      '칭찬에는 약하고 충고에는 강합니다',
      '무대가 없으면 힘이 빠집니다',
    ],
    best: 'GOLDEN', worst: 'CAT',
    art: 'peacock',
    colors: { bg1: '#123330', bg2: '#071b1a', fur: '#8fe6d6', fur2: '#4fb8aa', accent: '#6ef3b6', glow: 'rgba(110,243,182,.32)' },
  },
  SLOTH: {
    name: '효율 나무늘보', tagline: '최소 노력 최대 결과',
    one: '게으른 게 아니라, 움직일 이유가 있을 때까지 안 움직이는 겁니다.',
    features: [
      '게으른 게 아니라 동선이 짧습니다',
      '“나중에”가 진짜로 나중에 옵니다',
      '급한 일만 골라서 처리합니다',
      '마음은 넓고 손은 느립니다',
    ],
    best: 'OWL', worst: 'BEAVER',
    art: 'sloth',
    colors: { bg1: '#2c2c36', bg2: '#131318', fur: '#bdb8cb', fur2: '#8e8a9c', accent: '#d9d3e8', glow: 'rgba(200,190,230,.28)' },
  },
};

/* ---------------------------------------------------------------
   12문항
   --------------------------------------------------------------- */
const QS = [
  { q: '단톡방에 알림이 100개 쌓였다.', opts: [
    { t: '다 읽고 요약까지 해준다', w: ['GOLDEN', 'BEAVER'] },
    { t: '안 읽음 표시 그대로 둔다', w: ['SLOTH', 'CAT'] }] },
  { q: '여행을 떠난다면?', opts: [
    { t: '동선·예약까지 엑셀로 짠다', w: ['BEAVER', 'OWL'] },
    { t: '숙소만 잡고 나머지는 현지에서', w: ['PEACOCK', 'SLOTH'] }] },
  { q: '친구가 고민을 털어놓는다.', opts: [
    { t: '일단 다 들어주고 같이 화내준다', w: ['GOLDEN', 'HEDGEHOG'] },
    { t: '원인과 해결책을 정리해준다', w: ['OWL', 'BEAVER'] }] },
  { q: '회식이 끝난 밤 11시, 나는?', opts: [
    { t: '2차 가자고 먼저 말한다', w: ['PEACOCK', 'GOLDEN'] },
    { t: '조용히 사라진다', w: ['CAT', 'SLOTH'] }] },
  { q: '새벽 2시, 알고리즘이 이상한 영상을 추천했다.', opts: [
    { t: '3시간 정주행한다', w: ['OWL', 'WOLF'] },
    { t: '일단 저장하고 잔다', w: ['BEAVER', 'SLOTH'] }] },
  { q: '서운한 일이 생겼다.', opts: [
    { t: '바로 말해서 풀고 싶다', w: ['GOLDEN', 'PEACOCK'] },
    { t: '일단 참고 거리를 둔다', w: ['HEDGEHOG', 'CAT'] }] },
  { q: '아는 사람이 거의 없는 모임에 갔다.', opts: [
    { t: '먼저 말 걸고 분위기를 띄운다', w: ['PEACOCK', 'GOLDEN'] },
    { t: '한 명만 사귀면 충분하다', w: ['CAT', 'HEDGEHOG'] }] },
  { q: '뭔가를 새로 시작할 때?', opts: [
    { t: '계획표와 체크리스트부터', w: ['BEAVER', 'OWL'] },
    { t: '일단 시작하고 고쳐나간다', w: ['PEACOCK', 'WOLF'] }] },
  { q: '연락이 잘 안 오는 상대.', opts: [
    { t: '계속 신경이 쓰인다', w: ['HEDGEHOG', 'GOLDEN'] },
    { t: '할 일 하다 보면 잊는다', w: ['SLOTH', 'CAT'] }] },
  { q: '사소한 실수를 했다.', opts: [
    { t: '그 장면을 3일간 재생한다', w: ['HEDGEHOG', 'OWL'] },
    { t: '“그럴 수 있지” 하고 넘어간다', w: ['SLOTH', 'WOLF'] }] },
  { q: '번아웃이 왔다.', opts: [
    { t: '혼자 조용히 재충전한다', w: ['CAT', 'OWL'] },
    { t: '사람들을 만나 에너지를 채운다', w: ['GOLDEN', 'PEACOCK'] }] },
  { q: '내 책상 위는?', opts: [
    { t: '정리되어 있어야 직성이 풀린다', w: ['BEAVER', 'HEDGEHOG'] },
    { t: '어질러져도 손 닿는 곳에 있으면 된다', w: ['SLOTH', 'WOLF'] }] },
];

/* ---------------------------------------------------------------
   SVG 아바타
   --------------------------------------------------------------- */
function avatarSvg(key, size = 160) {
  const t = TYPES[key];
  const c = t.colors;
  const uid = key;
  const fur = `url(#fur-${uid})`;
  let back = '';
  let face = '';
  let front = '';

  if (t.art === 'wolf') {
    back = `
      <path d="M72 82 L82 20 L120 58 Z" fill="${fur}"/>
      <path d="M168 82 L158 20 L120 58 Z" fill="${fur}"/>
      <path d="M84 68 L89 38 L105 57 Z" fill="#3b2f58"/>
      <path d="M156 68 L151 38 L135 57 Z" fill="#3b2f58"/>`;
    face = `
      <ellipse cx="98" cy="112" rx="7.5" ry="9.5" fill="#241a3a"/>
      <ellipse cx="142" cy="112" rx="7.5" ry="9.5" fill="#241a3a"/>
      <circle cx="100.5" cy="108.5" r="2.6" fill="#fff"/>
      <circle cx="144.5" cy="108.5" r="2.6" fill="#fff"/>
      <path d="M89 96 l17 -5" stroke="#241a3a" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M151 96 l-17 -5" stroke="#241a3a" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="120" cy="144" rx="25" ry="17" fill="#e9eef9"/>
      <path d="M113 138 q7 -7 14 0 q-7 8 -14 0" fill="#241a3a"/>
      <path d="M120 145 v6 M120 151 q-7 6 -12 0 M120 151 q7 6 12 0" stroke="#241a3a" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  } else if (t.art === 'cat') {
    back = `
      <path d="M78 78 L84 30 L118 60 Z" fill="${fur}"/>
      <path d="M162 78 L156 30 L122 60 Z" fill="${fur}"/>
      <path d="M88 68 L92 45 L108 62 Z" fill="#ff9dbb"/>
      <path d="M152 68 L148 45 L132 62 Z" fill="#ff9dbb"/>`;
    face = `
      <ellipse cx="98" cy="112" rx="8" ry="10" fill="#4a2333"/>
      <ellipse cx="142" cy="112" rx="8" ry="10" fill="#4a2333"/>
      <circle cx="100.5" cy="108" r="3" fill="#fff"/>
      <circle cx="144.5" cy="108" r="3" fill="#fff"/>
      <path d="M112 132 q8 -6 16 0 q-8 8 -16 0" fill="#ff7ba9"/>
      <path d="M120 138 v5 M120 143 q-6 5 -11 0 M120 143 q6 5 11 0" stroke="#4a2333" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <g stroke="#4a2333" stroke-width="2" stroke-linecap="round" opacity=".7">
        <path d="M72 128 h-22"/><path d="M74 136 h-22"/><path d="M168 128 h22"/><path d="M166 136 h22"/>
      </g>
      <circle cx="84" cy="132" r="9" fill="#ff9dbb" opacity=".45"/>
      <circle cx="156" cy="132" r="9" fill="#ff9dbb" opacity=".45"/>`;
  } else if (t.art === 'hedgehog') {
    let spikes = '';
    for (let a = 195; a <= 345; a += 15) {
      const rad = (a * Math.PI) / 180;
      const bx = 120 + Math.cos(rad) * 56;
      const by = 118 + Math.sin(rad) * 56;
      const tx = 120 + Math.cos(rad) * 88;
      const ty = 118 + Math.sin(rad) * 88;
      const px = Math.cos(rad + Math.PI / 2) * 11;
      const py = Math.sin(rad + Math.PI / 2) * 11;
      spikes += `<path d="M${bx + px} ${by + py} L${tx} ${ty} L${bx - px} ${by - py} Z" fill="#8a6a44"/>`;
    }
    back = spikes;
    face = `
      <circle cx="70" cy="86" r="12" fill="${fur}"/>
      <circle cx="170" cy="86" r="12" fill="${fur}"/>
      <ellipse cx="99" cy="114" rx="6.5" ry="8" fill="#2a2015"/>
      <ellipse cx="141" cy="114" rx="6.5" ry="8" fill="#2a2015"/>
      <circle cx="101" cy="111" r="2.2" fill="#fff"/>
      <circle cx="143" cy="111" r="2.2" fill="#fff"/>
      <path d="M89 100 q9 -8 18 -1" stroke="#2a2015" stroke-width="3.6" fill="none" stroke-linecap="round"/>
      <path d="M151 100 q-9 -8 -18 -1" stroke="#2a2015" stroke-width="3.6" fill="none" stroke-linecap="round"/>
      <ellipse cx="120" cy="142" rx="9" ry="7" fill="#4a3a25"/>
      <path d="M120 149 v6" stroke="#2a2015" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="86" cy="130" r="8" fill="#ff9dbb" opacity=".4"/>
      <circle cx="154" cy="130" r="8" fill="#ff9dbb" opacity=".4"/>`;
  } else if (t.art === 'golden') {
    back = `
      <ellipse cx="46" cy="132" rx="21" ry="40" fill="url(#fur-${uid})" transform="rotate(-14 46 132)"/>
      <ellipse cx="194" cy="132" rx="21" ry="40" fill="url(#fur-${uid})" transform="rotate(14 194 132)"/>`;
    face = `
      <path d="M88 108 q10 -10 20 0" stroke="#4a3418" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M132 108 q10 -10 20 0" stroke="#4a3418" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="120" cy="140" rx="9" ry="6.5" fill="#4a3418"/>
      <path d="M120 147 v6" stroke="#4a3418" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M104 156 q16 14 32 0" fill="#4a3418"/>
      <ellipse cx="120" cy="162" rx="10" ry="8" fill="#ff8fa3"/>
      <circle cx="82" cy="132" r="9" fill="#ff9dbb" opacity=".45"/>
      <circle cx="158" cy="132" r="9" fill="#ff9dbb" opacity=".45"/>`;
  } else if (t.art === 'owl') {
    back = `
      <path d="M92 64 l-8 -26 l24 14 Z" fill="${fur}"/>
      <path d="M148 64 l8 -26 l-24 14 Z" fill="${fur}"/>`;
    face = `
      <circle cx="98" cy="112" r="21" fill="#f2f6ff"/>
      <circle cx="142" cy="112" r="21" fill="#f2f6ff"/>
      <circle cx="99" cy="113" r="10" fill="#151b28"/>
      <circle cx="141" cy="113" r="10" fill="#151b28"/>
      <circle cx="102" cy="109" r="3.2" fill="#fff"/>
      <circle cx="144" cy="109" r="3.2" fill="#fff"/>
      <path d="M120 120 l-10 9 l10 9 l10 -9 Z" fill="#f5a623"/>
      <path d="M96 90 q8 -6 16 0" stroke="#2b3a4d" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M128 90 q8 -6 16 0" stroke="#2b3a4d" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      <path d="M100 158 q20 12 40 0" stroke="#2b3a4d" stroke-width="3" fill="none" opacity=".5"/>`;
  } else if (t.art === 'beaver') {
    back = `
      <circle cx="72" cy="88" r="14" fill="${fur}"/>
      <circle cx="168" cy="88" r="14" fill="${fur}"/>`;
    face = `
      <ellipse cx="99" cy="110" rx="7" ry="9" fill="#2e1c10"/>
      <ellipse cx="141" cy="110" rx="7" ry="9" fill="#2e1c10"/>
      <circle cx="101" cy="107" r="2.4" fill="#fff"/>
      <circle cx="143" cy="107" r="2.4" fill="#fff"/>
      <ellipse cx="120" cy="138" rx="26" ry="18" fill="#efc7a4"/>
      <ellipse cx="120" cy="130" rx="9" ry="6" fill="#2e1c10"/>
      <path d="M120 136 v5" stroke="#2e1c10" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="112" y="141" width="7" height="13" rx="2.5" fill="#fff" stroke="#d8d0c4" stroke-width="1"/>
      <rect x="121" y="141" width="7" height="13" rx="2.5" fill="#fff" stroke="#d8d0c4" stroke-width="1"/>
      <circle cx="84" cy="130" r="8" fill="#ff9d7a" opacity=".4"/>
      <circle cx="156" cy="130" r="8" fill="#ff9d7a" opacity=".4"/>`;
  } else if (t.art === 'peacock') {
    back = `
      <g stroke="#2f9a8b" stroke-width="3.4" fill="none" stroke-linecap="round">
        <path d="M120 56 C118 34 112 22 104 12"/>
        <path d="M120 56 C121 32 124 20 130 8"/>
        <path d="M120 56 C126 36 136 26 148 20"/>
      </g>
      <circle cx="104" cy="11" r="6" fill="#6ef3b6"/>
      <circle cx="131" cy="7" r="6" fill="#ffc542"/>
      <circle cx="149" cy="19" r="6" fill="#6ef3b6"/>`;
    face = `
      <ellipse cx="98" cy="112" rx="8" ry="9.5" fill="#0f3d38"/>
      <ellipse cx="142" cy="112" rx="8" ry="9.5" fill="#0f3d38"/>
      <circle cx="100.5" cy="108.5" r="3" fill="#fff"/>
      <circle cx="144.5" cy="108.5" r="3" fill="#fff"/>
      <path d="M88 96 l18 -6" stroke="#0f3d38" stroke-width="4" stroke-linecap="round"/>
      <path d="M152 96 l-18 -6" stroke="#0f3d38" stroke-width="4" stroke-linecap="round"/>
      <path d="M106 138 q14 12 28 0" stroke="#0f3d38" stroke-width="4" fill="none" stroke-linecap="round"/>
      <circle cx="84" cy="132" r="9" fill="#6ef3b6" opacity=".28"/>
      <circle cx="156" cy="132" r="9" fill="#6ef3b6" opacity=".28"/>`;
    front = `
      <g fill="#ffffff" opacity=".9">
        <path d="M46 62 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z"/>
        <path d="M196 96 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z"/>
      </g>`;
  } else {
    // sloth
    back = '';
    face = `
      <path d="M90 112 q9 8 18 2" stroke="#2c2c36" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <path d="M132 114 q9 6 18 -2" stroke="#2c2c36" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="120" cy="140" rx="11" ry="8" fill="#5c5868"/>
      <path d="M120 148 v5 M120 153 q-6 4 -10 0 M120 153 q6 4 10 0" stroke="#5c5868" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="84" cy="132" r="8" fill="#ff9dbb" opacity=".3"/>
      <circle cx="156" cy="132" r="8" fill="#ff9dbb" opacity=".3"/>
      <path d="M96 160 q24 10 48 0" stroke="#5c5868" stroke-width="2" fill="none" opacity=".5"/>`;
    front = `
      <g transform="rotate(-18 120 54)">
        <ellipse cx="120" cy="54" rx="20" ry="10" fill="#6ee7a8"/>
        <path d="M120 54 l0 18" stroke="#3fae77" stroke-width="3" stroke-linecap="round"/>
        <path d="M100 54 q20 -8 40 0" stroke="#3fae77" stroke-width="2" fill="none" opacity=".7"/>
      </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="${size}" height="${size}" role="img" aria-label="${t.name}">
    <defs>
      <linearGradient id="bg-${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${c.bg1}"/><stop offset="1" stop-color="${c.bg2}"/>
      </linearGradient>
      <linearGradient id="fur-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c.fur}"/><stop offset="1" stop-color="${c.fur2}"/>
      </linearGradient>
    </defs>
    <rect width="240" height="240" rx="56" fill="url(#bg-${uid})"/>
    <circle cx="120" cy="120" r="96" fill="${c.accent}" opacity=".08"/>
    ${back}
    <ellipse cx="120" cy="252" rx="86" ry="66" fill="${c.fur2}" opacity=".9"/>
    <circle cx="120" cy="120" r="62" fill="${fur}"/>
    <circle cx="120" cy="120" r="62" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/>
    ${face}
    ${front}
  </svg>`;
}

/* ---------------------------------------------------------------
   상태 · 점수
   --------------------------------------------------------------- */
let answers = [];
let idx = 0;
let currentKey = null;

function computeType(ans) {
  const scores = {};
  Object.keys(TYPES).forEach((k) => (scores[k] = 0));
  ans.forEach((a, i) => {
    const opt = QS[i].opts[a] || QS[i].opts[0];
    opt.w.forEach((k) => (scores[k] += 1));
  });
  const salt = ans.join('');
  const ranked = Object.entries(scores).sort((x, y) => {
    if (y[1] !== x[1]) return y[1] - x[1];
    return hashStr(x[0] + salt) - hashStr(y[0] + salt);
  });
  return { key: ranked[0][0], scores, ranked };
}

function show(view) {
  ['introView', 'quizView', 'resultView'].forEach((id) => {
    document.getElementById(id).classList.toggle('hidden', id !== view);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  window.__stage = view;
}

/* ---------------------------------------------------------------
   퀴즈
   --------------------------------------------------------------- */
function renderQuestion() {
  const q = QS[idx];
  $('#qNo').textContent = `Q${idx + 1}`;
  $('#qText').textContent = q.q;
  $('#quizCount').textContent = `${idx + 1} / ${QS.length}`;
  const pct = Math.round(((idx + 1) / QS.length) * 100);
  $('#qFill').style.width = `${pct}%`;
  $('#qPct').textContent = `${pct}%`;
  $('#quizBack').classList.toggle('hidden', idx === 0);
  $('#qOpts').innerHTML = q.opts
    .map(
      (o, i) => `
      <button class="q-opt ${answers[idx] === i ? 'is-on' : ''}" type="button" data-opt="${i}">
        <span class="q-opt__key">${i === 0 ? 'A' : 'B'}</span><span>${o.t}</span>
      </button>`
    )
    .join('');
  $$('#qOpts .q-opt').forEach((btn) => btn.addEventListener('click', () => pick(Number(btn.dataset.opt))));
  const card = $('#qCard');
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
}

function pick(i) {
  answers[idx] = i;
  $$('#qOpts .q-opt').forEach((btn) => btn.classList.toggle('is-on', Number(btn.dataset.opt) === i));
  if (idx < QS.length - 1) {
    setTimeout(() => {
      idx += 1;
      renderQuestion();
    }, 160);
  } else {
    setTimeout(finish, 200);
  }
}

function finish() {
  const res = computeType(answers);
  renderResult(res.key, { name: window.__personalityName || '', shared: false });
}

/* ---------------------------------------------------------------
   결과
   --------------------------------------------------------------- */
function renderResult(key, { name = '', shared = false, answersIn = null } = {}) {
  const t = TYPES[key] || TYPES.CAT;
  currentKey = key in TYPES ? key : 'CAT';
  window.__personality = {
    type: currentKey,
    typeName: t.name,
    name: name || '이름 없음',
    features: t.features.length,
    best: t.best,
    worst: t.worst,
    answers: answersIn ? answersIn.slice() : answers.slice(),
    stage: 'result',
  };

  $('#resultBanner').classList.toggle('hidden', !shared);
  if (shared) $('#resultBanner').textContent = '친구가 보낸 결과예요. 같은 유형이면 인연입니다.';

  $('#typeArt').innerHTML = avatarSvg(currentKey, 168);
  $('#typeName').textContent = t.name;
  $('#typeTagline').textContent = t.tagline;
  $('#typeOne').textContent = t.one;
  $('#features').innerHTML = t.features.map((f) => `<li>${f}</li>`).join('');

  const card = $('#typeCard');
  card.style.setProperty('--type-glow', t.colors.glow);
  card.style.setProperty('--type-accent', t.colors.accent);

  $('#bestArt').innerHTML = avatarSvg(t.best, 74);
  $('#bestName').textContent = TYPES[t.best].name;
  $('#bestDesc').textContent = TYPES[t.best].tagline;
  $('#worstArt').innerHTML = avatarSvg(t.worst, 74);
  $('#worstName').textContent = TYPES[t.worst].name;
  $('#worstDesc').textContent = TYPES[t.worst].tagline;

  const url = absoluteUrl('/personality/', { t: currentKey, ...(name ? { n: name } : {}) });
  $('#shareUrl').value = url;
  window.__lastShareUrl = url;
  window.__personality.shareUrl = url;

  saveRecent({
    app: 'personality',
    title: `${name ? `${name}은 ` : ''}${t.name}`,
    sub: `${t.tagline} · 찰떡 ${TYPES[t.best].name}`,
    url,
  });

  renderCard(currentKey, name).catch((err) => console.error('카드 생성 실패', err));
  show('resultView');
  history.replaceState(null, '', url);
  window.__personalityReady = true;
}

/* ---------------------------------------------------------------
   Canvas 카드 (1080×1920)
   --------------------------------------------------------------- */
async function renderCard(key, name) {
  const t = TYPES[key];
  const c = t.colors;
  const img = await svgToImage(avatarSvg(key, 420));
  const W = 1080;
  const H = 1920;
  return makeCard({
    app: 'personality',
    width: W,
    height: H,
    draw: (ctx) => {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, c.bg1);
      bg.addColorStop(0.42, '#150c27');
      bg.addColorStop(1, '#0b0517');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W / 2, 340, 30, W / 2, 340, 640);
      glow.addColorStop(0, c.glow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      setFont(ctx, 22, 800);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillText('P E R S O N A L I T Y   R E P O R T', W / 2, 76);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 18;
      ctx.drawImage(img, W / 2 - 210, 118, 420, 420);
      ctx.restore();

      setFont(ctx, 72, 900);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(t.name, W / 2, 638);

      setFont(ctx, 32, 700);
      ctx.fillStyle = c.accent;
      ctx.fillText(t.tagline, W / 2, 692);

      if (name) {
        setFont(ctx, 24, 600);
        ctx.fillStyle = 'rgba(255,255,255,.55)';
        ctx.fillText(`${name}님의 결과`, W / 2, 732);
      }

      // 한 줄
      const qY = 768;
      roundRect(ctx, 80, qY, W - 160, 168, 24);
      ctx.fillStyle = 'rgba(255,255,255,.055)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.12)';
      ctx.lineWidth = 2;
      ctx.stroke();
      setFont(ctx, 28, 600);
      ctx.fillStyle = '#f3eeff';
      wrapLines(ctx, t.one, W - 250).slice(0, 2).forEach((line, i) => {
        ctx.fillText(line, W / 2, qY + 80 + i * 42);
      });

      // 팩폭 특징
      ctx.textAlign = 'left';
      setFont(ctx, 25, 900);
      ctx.fillStyle = c.accent;
      ctx.fillText('팩폭 특징', 96, 1000);

      let y = 1024;
      t.features.forEach((f, i) => {
        roundRect(ctx, 80, y, W - 160, 92, 18);
        ctx.fillStyle = 'rgba(255,255,255,.045)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(124, y + 46, 18, 0, Math.PI * 2);
        ctx.fillStyle = c.accent;
        ctx.fill();
        setFont(ctx, 22, 900);
        ctx.fillStyle = '#14102a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 124, y + 47);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        setFont(ctx, 26, 600);
        ctx.fillStyle = '#f2ecff';
        wrapLines(ctx, f, W - 310).slice(0, 2).forEach((line, li) => {
          ctx.fillText(line, 164, y + 40 + li * 32);
        });
        y += 106;
      });

      // 궁합
      const mY = 1466;
      roundRect(ctx, 80, mY, W - 160, 158, 22);
      ctx.fillStyle = 'rgba(110,243,182,.07)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(110,243,182,.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      setFont(ctx, 20, 800);
      ctx.fillStyle = '#6ef3b6';
      ctx.fillText('찰떡 궁합', 120, mY + 42);
      setFont(ctx, 30, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(TYPES[t.best].name, 120, mY + 84);
      setFont(ctx, 20, 500);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText(TYPES[t.best].tagline, 120, mY + 122);

      setFont(ctx, 20, 800);
      ctx.fillStyle = '#ff9dbb';
      ctx.fillText('상극', 590, mY + 42);
      setFont(ctx, 30, 800);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(TYPES[t.worst].name, 590, mY + 84);
      setFont(ctx, 20, 500);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillText(TYPES[t.worst].tagline, 590, mY + 122);

      setFont(ctx, 24, 700);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillText('친구 유형도 궁금하다면? 결과 링크를 보내보세요', W / 2, 1722);

      setFont(ctx, 20, 600);
      ctx.fillStyle = 'rgba(255,255,255,.38)';
      ctx.fillText('바이럴 놀이터 · 팩폭 성격 테스트', W / 2, 1822);
    },
  });
}

/* ---------------------------------------------------------------
   이벤트 · 부팅
   --------------------------------------------------------------- */
$('#startBtn').addEventListener('click', () => {
  answers = [];
  idx = 0;
  $('#quizWho').textContent = `${($('#pname').value || '').trim().slice(0, 10) || '나'}의 답변`;
  window.__personalityName = ($('#pname').value || '').trim().slice(0, 10);
  show('quizView');
  renderQuestion();
});

$('#quizBack').addEventListener('click', () => {
  if (idx === 0) return;
  idx -= 1;
  renderQuestion();
});

$('#savePng').addEventListener('click', async () => {
  try {
    if (!window.__cardUrl) await renderCard(currentKey, window.__personalityName || '');
    downloadCard(`성격유형-${TYPES[currentKey].name}.png`);
  } catch (err) {
    console.error(err);
    toast('이미지 생성에 실패했어요', 'warn');
  }
});

async function copyLink() {
  const url = $('#shareUrl').value || window.__lastShareUrl;
  const ok = await copyText(url);
  toast(ok ? '결과 링크를 복사했어요' : '복사가 막혔어요. 주소창 링크를 복사해 주세요', ok ? 'ok' : 'warn');
}
$('#copyLink').addEventListener('click', copyLink);
$('#copyLink2').addEventListener('click', copyLink);

$('#againBtn').addEventListener('click', () => {
  answers = [];
  idx = 0;
  history.replaceState(null, '', '/personality/');
  show('introView');
});

function boot() {
  window.__stage = 'intro';
  const params = new URLSearchParams(location.search);
  const type = params.get('t');
  const name = (params.get('n') || '').slice(0, 10);
  if (type && TYPES[type]) {
    window.__personalityName = name;
    // 공유 링크: 유형만 복원 (답변은 결과에 필요한 정보가 아님)
    renderResult(type, { name, shared: true });
    return;
  }
  window.__personalityReady = true;
}

boot();
