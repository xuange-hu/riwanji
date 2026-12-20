#!/usr/bin/env node
/* ============================================================
   tools/smoke-test.js
   无浏览器冒烟测试：用微型 DOM 桩在 Node 里真实执行
   data/*.js + js/ 模块（util→data→state→router→components→pages→app），把每个页面渲染一遍并断言输出。

   用法： node tools/smoke-test.js
   ============================================================ */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
let passed = 0;
const failures = [];

function ok(cond, label) {
  if (cond) { passed++; console.log('  ✓ ' + label); }
  else { failures.push(label); console.log('  ✗ ' + label); }
}

/* ---------- 微型 DOM 桩 ---------- */

function makeEl(id) {
  const el = {
    id: id || '',
    tagName: 'DIV',
    innerHTML: '',
    textContent: '',
    value: '',
    hidden: false,
    style: {},
    attrs: {},
    classList: {
      _set: new Set(),
      toggle(c, on) { if (on) el.classList._set.add(c); else el.classList._set.delete(c); },
      add(c) { el.classList._set.add(c); },
      remove(c) { el.classList._set.delete(c); },
      contains(c) { return el.classList._set.has(c); }
    },
    setAttribute(k, v) { el.attrs[k] = String(v); },
    getAttribute(k) { return el.attrs[k] == null ? null : el.attrs[k]; },
    handlers: {},
    addEventListener(type, fn) { (this.handlers[type] ||= []).push(fn); },
    fire(type, event) { for (const fn of this.handlers[type] || []) fn(event); },
    appendChild() {},
    closest() { return null; },
    querySelector() { return makeEl(''); },
    querySelectorAll() { return []; }
  };
  return el;
}

const elRegistry = {};
['#app', '#theme-toggle', '#menu-toggle', '#main-nav', '#search-suggest',
 '#global-search', '#compare-tray', '#compare-tray-items', '#compare-clear',
 '#hero-search'].forEach((id) => { elRegistry[id] = makeEl(id); });

const docHandlers = {};
const winHandlers = {};

const documentStub = {
  documentElement: makeEl('html'),
  head: {
    // manifest 驱动的分片加载：直接在沙盒里执行文件内容
    appendChild(script) {
      const file = path.join(ROOT, script.src);
      setImmediate(() => {
        if (!fs.existsSync(file)) { if (script.onerror) script.onerror(); return; }
        try {
          const code = fs.readFileSync(file, 'utf8');
          new Function('window', code)(windowStub);
          if (script.onload) script.onload();
        } catch (e) {
          console.log('  [加载失败] ' + script.src + '：' + e.message);
          if (script.onerror) script.onerror();
        }
      });
    }
  },
  querySelector(sel) { return elRegistry[sel] || makeEl(''); },
  getElementById(id) {
    const k = '#' + id;
    return elRegistry[k] || (elRegistry[k] = makeEl(k));
  },
  querySelectorAll() { return []; },
  createElement() { return makeEl(''); },
  addEventListener(type, fn) { (docHandlers[type] = docHandlers[type] || []).push(fn); }
};

const storage = {};
const windowStub = {
  addEventListener(type, fn) { (winHandlers[type] = winHandlers[type] || []).push(fn); },
  scrollTo() {},
  DB_CHUNKS: undefined
};

const locationStub = { hash: '#/' };
const localStorageStub = {
  getItem(k) { return storage[k] == null ? null : storage[k]; },
  setItem(k, v) { storage[k] = String(v); }
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- 执行应用 ---------- */

async function main() {
  console.log('══════ 冒烟测试 ══════');

  new Function('window', fs.readFileSync(path.join(ROOT, 'data', 'categories.js'), 'utf8'))(windowStub);
  const manifestCode = fs.readFileSync(path.join(ROOT, 'data', 'manifest.js'), 'utf8');
  new Function('window', manifestCode)(windowStub);

  const appCode = ['util', 'data', 'state', 'router', 'components', 'pages', 'app']
    .map((m) => fs.readFileSync(path.join(ROOT, 'js', m + '.js'), 'utf8')).join('\n');
  /* 本地图片覆盖表（N17）与浏览器一致先于模块加载 */
  new Function('window', fs.readFileSync(path.join(ROOT, 'data', 'enrich-local.js'), 'utf8'))(windowStub);
  new Function('window', 'document', 'location', 'localStorage', 'alert', 'console',
    appCode + '\nwindow.testHooks = {state, DATA, Q, renderCompare, renderFavorites, renderCompareTray, renderBrands, productImg};')(windowStub, documentStub, locationStub, localStorageStub,
    (m) => { throw new Error('alert: ' + m); }, console);

  await sleep(120); // 等待分片异步加载 + boot 完成
  /* 静态分片较多时 buildStaticDB 耗时上升，轮询等待 boot 注册路由（上限 10s） */
  for (let i = 0; i < 500 && !(winHandlers['hashchange'] || []).length; i++) await sleep(20);

  const appEl = elRegistry['#app'];
  ok(appEl.innerHTML.length > 800, '首页渲染成功（输出 ' + appEl.innerHTML.length + ' 字符）');
  ok(appEl.innerHTML.indexOf('日理万机') !== -1, '首页包含站名');
  ok(appEl.innerHTML.indexOf('hero-stats') !== -1, '首页包含统计区');

  // 找一个产品 id 用于详情页测试
  const chunks = windowStub.DB_CHUNKS || [];
  const all = [];
  chunks.forEach((c) => (c.products || []).forEach((p) => all.push(p)));
  ok(all.length > 0, '数据分片已载入（' + all.length + ' 个产品）');
  const trail = ['sony-walkman-tps-l2','nintendo-game-boy','nokia-3310'];
  ok(appEl.innerHTML.includes('口袋里的三台机器') && trail.every(id => all.some(p => p.id === id) && appEl.innerHTML.includes('href="#/product/' + id + '"')), '策展三站均链接到真实精选档案');
  const sample = all[0];

  const hashChange = (winHandlers['hashchange'] || [])[0];
  ok(typeof hashChange === 'function', 'hashchange 路由已注册');

  const routes = [
    ['#/products', '全部产品', '产品列表页'],
    ['#/products?cat=' + (sample.category || ''), '结果', '品类筛选页'],
    ['#/products?q=' + encodeURIComponent(sample.name), sample.name.split(' ')[0], '搜索结果页'],
    ['#/product/' + sample.id, '参数规格', '产品详情页'],
    ['#/compare', '产品对比', '对比页'],
    ['#/categories', '品类大全', '品类大全页'],
    ['#/ranking', '排行榜', '排行榜页'],
    ['#/timeline', '时间线', '时间线页'],
    ['#/favorites', '收藏', '收藏页'],
    ['#/about', '关于', '关于页'],
    ['#/no-such-page', '页面不存在', '404 页']
  ];

  for (const [hash, marker, label] of routes) {
    locationStub.hash = hash;
    try {
      await hashChange();
      if (hash === '#/categories') {
        const urls = [...new Set(Array.from(appEl.innerHTML.matchAll(/href="#\/products\?([^"]+)"/g), m => m[1]))];
        const empty = [];
        for (const url of urls) {
          const params = Object.fromEntries(new URLSearchParams(url.replace(/&amp;/g, '&')));
          if (!(await windowStub.testHooks.Q.search(params)).total) empty.push(url);
        }
        ok(urls.length > 0 && !empty.length, '精选导航实查 ' + urls.length + ' 个入口，空结果 ' + empty.length);
      }
      ok(appEl.innerHTML.indexOf(marker) !== -1, label + '（' + hash + '）渲染正常');
    } catch (e) {
      ok(false, label + '（' + hash + '）渲染异常：' + e.message);
    }
  }

  const h = windowStub.testHooks, ids = all.slice(0, 50).map(p => p.id);
  h.state.favorites = ids;
  const orig = h.Q.byIds.bind(h.Q); let requested;
  h.Q.byIds = (keys) => { requested = keys; return orig(keys); };
  for (const [raw,start,end] of [['-1',0,24],['2',24,48],['999',48,50]]) {
    const result = await h.renderFavorites(new URLSearchParams({page:raw}));
    ok(JSON.stringify(requested) === JSON.stringify(ids.slice(start,end)) && result.includes('共 50 款'), '收藏分页 ' + raw + ' 保留总数且只加载本页');
  }
  h.state.compare = ids.slice(0,2);
  for (const [prices,count] of [[[null,null],0],[[0,null],1],[[99,99],2],[[89,99],1]]) {
    h.Q.byIds = async () => all.slice(0,2).map((p,i) => ({...p,price:prices[i]}));
    const html = await h.renderCompare(new URLSearchParams());
    ok(html.includes('不等于今天的购买力') && html.includes('不同品类'), '对比解释保留价格及评分适用边界');
    const row = html.match(/上市价格<\/th>(.*?)<\/tr>/);
    ok(row && (row[1].match(/class="best"/g)||[]).length === count, '最低价边界 ' + JSON.stringify(prices));
  }
  h.Q.byIds = orig;
  h.state.favorites = [];
  await h.renderFavorites(new URLSearchParams({ids:'missing-product,'+ids[0]}));
  ok(JSON.stringify(h.state.favorites) === JSON.stringify([ids[0]]), '分享收藏不持久化不存在的 ID');
  await h.renderCompare(new URLSearchParams({ids:'bad-a,bad-b,bad-c,'+ids[0]}));
  ok(JSON.stringify(h.state.compare) === JSON.stringify([ids[0],ids[1]]), '分享对比合并语义：无效 ID 不入库，本地清单不被清空');
  await h.renderCompare(new URLSearchParams({ids:ids[2]+','+ids[3]}));
  ok(JSON.stringify(h.state.compare) === JSON.stringify([ids[2],ids[3],ids[0]]), '分享对比名额：新条目优先占位，本地存量补位，截断至上限 3');
  h.DATA.online = true;
  const pending = [];
  h.Q.byIds = () => new Promise((resolve,reject) => pending.push({resolve,reject}));
  h.state.compare = [ids[0]]; h.renderCompareTray();
  h.state.compare = [ids[1]]; h.renderCompareTray();
  pending[1].resolve([all[1]]); await sleep(0);
  const latest = elRegistry['#compare-tray-items'].innerHTML;
  pending[0].resolve([all[0]]); await sleep(0);
  ok(elRegistry['#compare-tray-items'].innerHTML === latest, '对比浮条忽略逆序返回的旧成功响应');
  h.renderCompareTray(); h.renderCompareTray();
  pending[3].resolve([all[1]]); await sleep(0);
  pending[2].reject(new Error('old request')); await sleep(0);
  ok(elRegistry['#compare-tray-items'].innerHTML === latest, '对比浮条忽略旧请求错误');
  h.Q.byIds = orig; h.DATA.online = false;
  // 搜索加权逻辑（通过详情页产品名反查）
  locationStub.hash = '#/products?q=' + encodeURIComponent('iPhone');
  await hashChange();
  ok(appEl.innerHTML.indexOf('iPhone') !== -1, '搜索 “iPhone” 命中结果');
  ok(elRegistry['#global-search'].value === 'iPhone', '搜索框回显当前查询词');
  locationStub.hash = '#/';
  await hashChange();
  ok(elRegistry['#global-search'].value === '', '回到首页搜索框清空');

  console.log('');
  const signature = async () => { const m = await h.Q.meta(); return JSON.stringify([m.brands, m.categories.map(c => [c.id, c.count, c.leaves]), (await h.Q.brands()).items.map(b => [b.name,b.count])]); };
  const input = elRegistry['#global-search'], box = elRegistry['#search-suggest'];
  const press = (key, extra = {}) => input.fire('keydown', {key, preventDefault() {}, ...extra});
  input.value = 'sony';
  const oldHash = locationStub.hash;
  press('Enter', {isComposing:true});
  ok(locationStub.hash === oldHash, '输入法确认候选词不跳页');
  const options = [0,1,2].map(i => ({...makeEl('opt-'+i), scrollIntoView() {}}));
  box.querySelectorAll = () => options; box.hidden = false;
  press('ArrowUp');
  ok(input.getAttribute('aria-activedescendant') === 'opt-2', '第一次按上箭头选中末项');
  let finish; const suggest = h.Q.suggest;
  h.Q.suggest = () => new Promise(resolve => {finish = resolve;});
  input.fire('input', {}); await sleep(150); press('Escape');
  finish([sample]); await sleep(0); h.Q.suggest = suggest;
  ok(box.hidden && input.getAttribute('aria-expanded') === 'false', 'Escape 后迟到的建议不会重开列表');
  const before = await signature();
  h.state.showDemo = true;
  const opened = await h.Q.brands();
  ok(opened.items.reduce((n,b) => n+b.count, 0) === h.DATA.meta.total, '直接进入品牌目录也加载启用的样本');
  await h.Q.search({pageSize:1});
  h.state.showDemo = false;
  ok(await signature() === before, '关闭样本后，品牌目录和产品筛选项完全恢复');
  /* 深链 #/brands 且 DATA.meta 未预热（在线模式首屏直达，无首页预热）：
     renderBrands 不能直接读 DATA.meta.total，否则 TypeError 白屏 */
  const metaBackup = h.DATA.meta;
  h.DATA.meta = null;
  const brandsHtml = await h.renderBrands(new URLSearchParams());
  ok(typeof brandsHtml === 'string' && brandsHtml.indexOf('品牌专区') !== -1, 'DATA.meta 未预热时品牌目录页不崩溃');
  h.DATA.meta = metaBackup;
  console.log('通过 ' + passed + ' 项，失败 ' + failures.length + ' 项');
  if (failures.length) {
    failures.forEach((f) => console.log('  ✗ ' + f));
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
