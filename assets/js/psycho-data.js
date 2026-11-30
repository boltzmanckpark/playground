/* 바이럴 놀이터 — 심리테스트 카탈로그 (외부 의존성 0)
   각 테스트는 assets/js/tests/<slug>.js 에 정의하고 여기서 모은다.
   새 테스트를 추가하려면 ① data 파일 작성 ② 이 파일에 import·등록 ③ test/<slug>/index.html 생성. */

import love from './tests/love.js';
import work from './tests/work.js';
import money from './tests/money.js';
import sense from './tests/sense.js';
import chat from './tests/chat.js';
import survival from './tests/survival.js';
import fate from './tests/fate.js';

export const PSYCHO_GROUPS = {
  all: { key: 'all', label: '전체', emoji: '🔮' },
  self: { key: 'self', label: '성격·심리', emoji: '🎭' },
  love: { key: 'love', label: '연애', emoji: '💘' },
  daily: { key: 'daily', label: '현생·머니', emoji: '🏢' },
  sense: { key: 'sense', label: '감성·밈', emoji: '🎨' },
  relation: { key: 'relation', label: '관계·생존', emoji: '💬' },
};

const list = [love, work, money, sense, chat, survival, fate];

const GROUP_MAP = {
  love: 'love',
  work: 'daily',
  money: 'daily',
  sense: 'sense',
  chat: 'relation',
  survival: 'relation',
  relation: 'relation',
  fate: 'self',
};

export const TESTS = {};
list.forEach((t) => {
  const group = GROUP_MAP[t.group] || 'self';
  TESTS[t.slug] = { ...t, groupKey: group };
});

export const TEST_ORDER = list.map((t) => t.slug);

export const PSYCHO_CARDS = TEST_ORDER.map((slug) => {
  const t = TESTS[slug];
  const g = PSYCHO_GROUPS[t.groupKey] || PSYCHO_GROUPS.self;
  return {
    key: slug,
    slug,
    emoji: t.emoji,
    title: t.title,
    short: t.navTitle,
    desc: t.desc,
    path: `/test/${slug}/`,
    cta: t.cta,
    badge: t.no === 'T01' || t.no === 'T02' ? 'HOT' : 'NEW',
    accent: t.theme.accent,
    tint: t.theme.dim,
    group: t.groupKey,
    groupLabel: g.label,
    groupEmoji: g.emoji,
    tags: t.tags,
    questions: t.questions.length,
    types: Object.keys(t.types).length,
  };
});
