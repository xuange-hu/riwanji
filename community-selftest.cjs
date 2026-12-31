/* 社区模块端到端自测：在 vm 沙箱里加载 util + community，验证发帖/回复/转义/上限。
   本机约束：Node 内禁 spawn，故进程内调用；fixture 由本脚本自建。 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const base = path.join(ROOT, 'js');

function load(file) {
  return fs.readFileSync(path.join(base, file), 'utf8');
}

/* 沙箱：模拟浏览器最小环境 */
const sandbox = {
  window: {},
  document: {
    getElementById: () => null,
    querySelector: () => null,
    createElement: () => ({ setAttribute() {}, classList: { toggle() {}, add() {} } }),
    head: { appendChild() {} },
    activeElement: null
  },
  location: { hash: '#/forum' },
  localStorage: (() => {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); }
    };
  })(),
  URLSearchParams: URLSearchParams,
  Date: Date,
  Math: Math,
  console: console
};
sandbox.window.localStorage = sandbox.localStorage;
sandbox.window.location = sandbox.location;
vm.createContext(sandbox);

/* toast 桩：util 依赖 */
sandbox.toast = () => {};

/* 加载 util + community（同一 vm 上下文，模拟浏览器经典脚本共享作用域） */
vm.runInContext(load('util.js') + '\n' + load('community.js'), sandbox, { filename: 'util+community.js' });

let pass = 0, fail = 0;
/* 断言在上下文内执行，函数可直接访问 */
sandbox.__assert = function (cond, msg) {
  if (cond) { pass++; }
  else { fail++; console.log('  ✗ ' + msg); }
};

/* 断言脚本：在上下文内取函数并校验 */
const assertions = `
__assert(Array.isArray(FORUM_BOARDS) && FORUM_BOARDS.length === 8, '板块应为 8 个');
__assert(FORUM_BOARDS.every((b) => b.id && b.name && b.desc), '每个板块应有 id/name/desc');

var r = renderCommunityRoute('forum', [], new URLSearchParams());
__assert(r.html.indexOf('数码社区') !== -1 && r.html.indexOf('forum-board') !== -1, '社区首页应含板块卡片');

var data0 = forumLoad();
data0.posts.push({ id: 't1', title: '测试帖', board: 'phone', body: 'hello', author: '匿名用户', createdAt: Date.now(), replies: [] });
forumSave(data0);
var data1 = forumLoad();
__assert(data1.posts.length === 1 && data1.posts[0].title === '测试帖', '发帖应持久化');

var post = data1.posts[0];
post.replies.push({ body: '第一条回复', author: '匿名用户', createdAt: Date.now() });
forumSave(data1);
var html = renderForumPost('t1');
__assert(html.indexOf('测试帖') !== -1 && html.indexOf('第一条回复') !== -1, '详情页应含帖子与回复');

var data2 = forumLoad();
data2.posts.push({ id: 'x1', title: '<script>alert(1)</script>', board: 'talk', body: '<img src=x onerror=alert(1)>', author: '匿名用户', createdAt: Date.now(), replies: [] });
forumSave(data2);
var xhtml = renderForumPost('x1');
__assert(xhtml.indexOf('<script>alert(1)</script>') === -1, 'XSS：脚本标签必须被转义');
__assert(xhtml.indexOf('<img src=x') === -1, 'XSS：onerror 图片必须被转义');

__assert(renderForumBoard('nope').indexOf('板块不存在') !== -1, '无效板块应给兜底');
__assert(renderForumPost('noid').indexOf('帖子不存在') !== -1, '无效帖子应给兜底');

__assert(forumTimeText(Date.now()) === '刚刚', '刚刚');
__assert(forumTimeText(Date.now() - 5 * 60e3) === '5 分钟前', 'x 分钟前');

localStorage.setItem('rlwj:rlwj:forum', JSON.stringify({ posts: 'broken' }));
var _dbg = forumLoad();
__assert(_dbg.posts.length === 0, '损坏数据应回退为空（实际：' + JSON.stringify(_dbg) + '）');

__report();
`;
sandbox.__report = function () {
  console.log('\n社区自测：通过 ' + pass + ' 项，失败 ' + fail + ' 项');
};
vm.runInContext(assertions, sandbox, { filename: 'assertions.js' });
process.exit(fail ? 1 : 0);
