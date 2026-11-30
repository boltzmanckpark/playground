import { APPS, $, getRecent, clearRecent, saveRecent, toast, boot } from './core.js';

boot('hub');

const ORDER = ['receipt', 'couple', 'personality', 'brainrot'];
const TAGLINES = {
  receipt: ['#연말정산', '#팩폭', '#감열지'],
  couple: ['#2인참여', '#초대링크', '#썸'],
  personality: ['#12문항', '#8유형', '#찰떡궁합'],
  brainrot: ['#뇌구조', '#전생직업', '#행운템'],
};

function renderGrid() {
  const grid = $('#grid');
  grid.innerHTML = ORDER.map((key, i) => {
    const app = APPS[key];
    const badge =
      app.badge === 'HOT'
        ? '<span class="badge badge--hot">🔥 HOT</span>'
        : '<span class="badge badge--new">✨ NEW</span>';
    return `
      <a class="game-card" href="${app.path}" data-app="${key}"
         style="--card-accent:${app.accent};--card-tint:${app.tint}">
        <div class="game-card__top">
          <span class="game-card__emoji" aria-hidden="true">${app.emoji}</span>
          <span class="game-card__badges">${badge}</span>
        </div>
        <h3>${app.title}</h3>
        <p>${app.desc}</p>
        <div class="game-card__tags">${TAGLINES[key].map((t) => `<span class="tag">${t}</span>`).join('')}</div>
        <div class="game-card__cta"><span>${i === 0 ? '영수증 뽑기' : i === 1 ? '궁합 보기' : i === 2 ? '테스트 시작' : '밈 만들기'}</span><span class="arrow">→</span></div>
      </a>`;
  }).join('');
}

function fmtDate(ts) {
  const d = new Date(ts);
  const diff = Date.now() - ts;
  if (diff < 60 * 1000) return '방금';
  if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}분 전`;
  if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}시간 전`;
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function renderRecent() {
  const list = getRecent();
  const box = $('#recentList');
  const count = $('#recentCount');
  const clearBtn = $('#clearRecent');
  count.textContent = list.length ? `${list.length}개` : '아직 없음';
  clearBtn.classList.toggle('hidden', list.length === 0);
  if (!list.length) {
    box.innerHTML = `<div class="empty">아직 저장된 결과가 없어요. 위에서 하나 골라 30초만 써 보세요 — 결과는 이 기기에만 남습니다.</div>`;
    return;
  }
  box.innerHTML = list
    .map((it) => {
      const app = APPS[it.app] || APPS.receipt;
      return `
        <a class="recent__item" href="${it.url}" data-recent="${it.app}">
          <span class="recent__emoji" aria-hidden="true">${app.emoji}</span>
          <span class="recent__body">
            <span class="recent__title">${it.title}</span>
            <span class="recent__sub">${it.sub || app.short}</span>
          </span>
          <span class="recent__date">${fmtDate(it.at)}</span>
        </a>`;
    })
    .join('');
}

$('#clearRecent').addEventListener('click', () => {
  clearRecent();
  renderRecent();
  toast('기록을 지웠어요');
});

$('#randomBtn').addEventListener('click', () => {
  const key = ORDER[Math.floor(Math.random() * ORDER.length)];
  location.href = APPS[key].path;
});

renderGrid();
renderRecent();

window.__hub = { apps: ORDER.length, recent: getRecent().length };
window.__vpReady = true;
