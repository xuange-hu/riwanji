/* js/state.js — 本地状态：收藏 / 对比 / 演示开关（localStorage）（app.js 拆分模块 3/7）
   加载序：util → data → state → router → components → pages → app */
'use strict';

/* ================= 本地状态 ================= */

const state = {
  favorites: store.get('favorites', []),
  compare: store.get('compare', []),
  reviews: store.get('reviews', {}),
  /* 默认跟随系统主题（问题 28）；手动切换后写 themeAuto=false 不再跟随。
     问题 P2-1：themeAuto=true 时以系统当前值为准，不用上次写盘的 theme 快照
     （否则刷新后跟随系统失效）；同时做类型校验（P3-1）。 */
  theme: (function () {
    const auto = store.get('themeAuto', true);
    const sys = (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) ? 'light' : 'dark';
    const saved = store.get('theme', null);
    if (auto === true) return sys;
    return (saved === 'light' || saved === 'dark') ? saved : sys;
  }()),
  showDemo: store.get('showDemo', false), /* 演示（合成）数据默认隐藏 */
  tlOpen: new Set(),  /* 时间线年份展开态（瞬态） */
  cmpDiff: false      /* 对比「只看差异」开关（瞬态） */
};

function saveState() {
  store.set('favorites', state.favorites);
  store.set('compare', state.compare);
  store.set('reviews', state.reviews);
  store.set('showDemo', state.showDemo);
}

/* 演示数据治理：source=bulk 的合成样本默认不进任何决策入口，用户可显式开关 */
const isDemo = (p) => p && p.source === 'bulk';
const demoVisible = () => !!state.showDemo;
function visibleProducts() {
  return demoVisible() ? DATA.products : DATA.products.filter((p) => !isDemo(p));
}

const isFav = (id) => state.favorites.indexOf(id) !== -1;
const inCompare = (id) => state.compare.indexOf(id) !== -1;

function toggleFav(id) {
  const i = state.favorites.indexOf(id);
  if (i === -1) {
    /* R8：收藏上限保护——无限累积会触发 localStorage 配额满，
       setItem 静默失败导致用户以为已收藏、刷新后丢失 */
    if (state.favorites.length >= CONFIG.FAV_MAX) {
      toast('收藏已达上限（' + CONFIG.FAV_MAX + ' 条），请先取消部分收藏');
      return;
    }
    state.favorites.push(id);
  } else state.favorites.splice(i, 1);
  saveState(); refreshFavButtons();
}

function toggleCompare(id) {
  const i = state.compare.indexOf(id);
  if (i !== -1) { state.compare.splice(i, 1); }
  else {
    if (state.compare.length >= CONFIG.COMPARE_MAX) { toast('最多同时对比 ' + CONFIG.COMPARE_MAX + ' 款产品'); return; }
    state.compare.push(id);
  }
  saveState(); refreshCmpButtons(); renderCompareTray();
}

function refreshFavButtons() {
  $$('[data-action="fav"]').forEach((b) => {
    const on = isFav(b.getAttribute('data-id'));
    b.classList.toggle('on', on);
    /* 问题 37：切换状态同步 aria-pressed（仅开关型按钮；纯移除 ✕ 不设） */
    if (b.classList.contains('btn') || b.classList.contains('icon-btn')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (b.classList.contains('btn')) b.textContent = on ? '♥ 已收藏' : '♥ 收藏';
  });
}

function refreshCmpButtons() {
  $$('[data-action="cmp"]').forEach((b) => {
    const on = inCompare(b.getAttribute('data-id'));
    b.classList.toggle('on', on);
    if (b.classList.contains('btn') || b.classList.contains('icon-btn')) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (b.classList.contains('btn')) b.textContent = on ? '⇋ 已加入对比' : '⇋ 加入对比';
  });
}

