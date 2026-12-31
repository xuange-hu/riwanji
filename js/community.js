/* ============================================================
   日理万机 · 数码社区（种子模块 v1）
   定位：数码产品数字博物馆之上的「讨论层」——论坛骨架，
         对标知乎/虎扑的垂类社区，但只聊数码产品。

   本期范围（种子）：
     · 板块列表（手机/笔电/相机/音频/外设/可穿戴/综合讨论/求助选购）
     · 发帖（标题/板块/正文，本地持久化，含 XSS 转义）
     · 帖子列表 + 详情 + 评论（楼层）
     · 本地数据模型：localStorage 持久化，键名 rlwj:forum
     · 未来升级点：云同步、审核流、UGC 反哺档案库（口碑数据）
   ============================================================ */
'use strict';

/* 板块定义：id → 名称/描述/图标（emoji 仅作视觉占位，不参与语义） */
const FORUM_BOARDS = [
  { id: 'phone', name: '手机', desc: '新机发布、参数讨论、系统体验', icon: '📱' },
  { id: 'laptop', name: '笔记本', desc: '轻薄本/游戏本、配置与散热', icon: '💻' },
  { id: 'camera', name: '相机影像', desc: '微单/手机影像、镜头与出片', icon: '📷' },
  { id: 'audio', name: '音频', desc: '耳机、音箱、播放器与听感', icon: '🎧' },
  { id: 'peripheral', name: '外设键鼠', desc: '键盘、鼠标、显示器、配件', icon: '⌨️' },
  { id: 'wearable', name: '可穿戴', desc: '手表、手环、VR/AR 设备', icon: '⌚' },
  { id: 'talk', name: '综合讨论', desc: '数码圈话题、行业动态、闲谈', icon: '💬' },
  { id: 'help', name: '求助选购', desc: '求推荐、求对比、购买决策求助', icon: '🧭' }
];

const FORUM_STORAGE_KEY = 'rlwj:forum';
const FORUM_TITLE_MAX = 100;
const FORUM_BODY_MAX = 4000;
const FORUM_REPLY_MAX = 2000;
const FORUM_MAX_POSTS = 100;
const FORUM_MAX_REPLIES = 30;

/* ---- 数据模型（本地持久化）---- */

function forumLoad() {
  const d = store.get(FORUM_STORAGE_KEY, { posts: [] });
  if (!d || typeof d !== 'object' || !Array.isArray(d.posts)) {
    return { posts: [] };
  }
  /* 类型校验：单帖字段缺失/类型不符直接剔除，防后续渲染崩溃 */
  d.posts = d.posts.filter((p) =>
    p && typeof p === 'object' &&
    typeof p.id === 'string' && typeof p.title === 'string' &&
    typeof p.board === 'string' && Array.isArray(p.replies)
  ).map((p) => ({
    id: p.id,
    title: String(p.title),
    board: String(p.board),
    body: typeof p.body === 'string' ? p.body : '',
    author: typeof p.author === 'string' && p.author ? p.author : '匿名用户',
    createdAt: Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
    replies: p.replies.filter((r) =>
      r && typeof r === 'object' && typeof r.body === 'string'
    ).map((r) => ({
      body: r.body,
      author: typeof r.author === 'string' && r.author ? r.author : '匿名用户',
      createdAt: Number.isFinite(r.createdAt) ? r.createdAt : Date.now()
    })).slice(0, FORUM_MAX_REPLIES)
  }));
  return d;
}

function forumSave(data) {
  store.set(FORUM_STORAGE_KEY, data);
}

/* 简易 id 生成（时间戳 + 随机数，避免依赖外部库） */
function forumNewId() {
  return 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---- 社区首页：板块 + 最新帖子 ---- */

function renderCommunityHome() {
  const data = forumLoad();
  const byBoard = {};
  for (const b of FORUM_BOARDS) byBoard[b.id] = { board: b, count: 0 };
  for (const p of data.posts) {
    if (byBoard[p.board]) byBoard[p.board].count += 1;
  }

  const boardCards = FORUM_BOARDS.map((b) => {
    const n = byBoard[b.id] ? byBoard[b.id].count : 0;
    return '<a class="forum-board" href="#/forum/' + esc(b.id) + '">' +
      '<span class="fb-icon" aria-hidden="true">' + b.icon + '</span>' +
      '<span class="fb-body"><strong>' + esc(b.name) + '</strong>' +
      '<small>' + esc(b.desc) + ' · ' + n + ' 帖</small></span>' +
      '</a>';
  }).join('');

  const latest = data.posts.slice(-8).reverse();
  const latestHtml = latest.length
    ? '<h2 class="sec-title">最新帖子</h2><ul class="forum-latest">' +
      latest.map((p) => {
        const b = FORUM_BOARDS.find((x) => x.id === p.board);
        return '<li><a href="#/forum/post/' + encodeURIComponent(p.id) + '">' +
          '<span class="fl-board">' + esc(b ? b.name : p.board) + '</span>' +
          esc(p.title) +
          '<small>' + forumTimeText(p.createdAt) + ' · ' + p.replies.length + ' 回复</small>' +
          '</a></li>';
      }).join('') + '</ul>'
    : '<p class="empty-hint">还没有人发帖，来发第一帖吧——' +
      '<a href="#/forum/new">去发帖 →</a></p>';

  return '<section class="forum" aria-label="数码社区">' +
    '<h2 class="sec-title">数码社区 · 讨论区</h2>' +
    '<p class="sec-sub">在这里和同好聊聊数码产品——新机体验、选购求助、参数争论，都欢迎。</p>' +
    '<div class="forum-boards">' + boardCards + '</div>' +
    latestHtml +
    '</section>';
}

/* ---- 板块页：该板块帖子列表 ---- */

function renderForumBoard(boardId) {
  const data = forumLoad();
  const board = FORUM_BOARDS.find((b) => b.id === boardId);
  if (!board) {
    return '<section class="forum"><h2 class="sec-title">板块不存在</h2>' +
      '<p class="empty-hint"><a href="#/forum">返回社区首页 →</a></p></section>';
  }
  const posts = data.posts.filter((p) => p.board === boardId).reverse();
  const listHtml = posts.length
    ? '<ul class="forum-list">' + posts.map((p) =>
        '<li><a href="#/forum/post/' + encodeURIComponent(p.id) + '">' +
        '<strong>' + esc(p.title) + '</strong>' +
        '<small>' + esc(p.author) + ' · ' + forumTimeText(p.createdAt) +
        ' · ' + p.replies.length + ' 回复</small></a></li>'
      ).join('') + '</ul>'
    : '<p class="empty-hint">该板块还没有帖子，<a href="#/forum/new?board=' + esc(boardId) + '">来发第一帖 →</a></p>';

  return '<section class="forum" aria-label="' + esc(board.name) + '板块">' +
    '<p class="breadcrumb"><a href="#/forum">社区</a> / ' + esc(board.name) + '</p>' +
    '<h2 class="sec-title">' + esc(board.icon) + ' ' + esc(board.name) + '</h2>' +
    '<p class="sec-sub">' + esc(board.desc) + '</p>' +
    '<p><a class="btn btn-primary" href="#/forum/new?board=' + esc(boardId) + '">在' + esc(board.name) + '发帖 →</a></p>' +
    listHtml +
    '</section>';
}

/* ---- 发帖页 ---- */

function renderForumNew(query) {
  const preBoard = (query && query.board && FORUM_BOARDS.some((b) => b.id === query.board))
    ? query.board : 'talk';
  const options = FORUM_BOARDS.map((b) =>
    '<option value="' + esc(b.id) + '"' + (b.id === preBoard ? ' selected' : '') + '>' +
    esc(b.name) + '</option>').join('');

  return '<section class="forum" aria-label="发帖">' +
    '<p class="breadcrumb"><a href="#/forum">社区</a> / 发帖</p>' +
    '<h2 class="sec-title">发布新帖</h2>' +
    '<form id="forum-new-form" class="forum-form" novalidate>' +
    '<label>标题<input id="forum-title" type="text" maxlength="' + FORUM_TITLE_MAX +
    '" required placeholder="一句话说清你想聊什么"></label>' +
    '<label>板块<select id="forum-board">' + options + '</select></label>' +
    '<label>正文<textarea id="forum-body" rows="10" maxlength="' + FORUM_BODY_MAX +
    '" placeholder="分享你的观点、体验或求助细节……（支持纯文本，链接会自动转义防注入）"></textarea></label>' +
    '<p class="form-actions"><button type="submit" class="btn btn-primary">发布</button>' +
    '<a class="btn" href="#/forum">取消</a></p>' +
    '<p class="form-hint">帖子保存在你的浏览器本地（演示阶段），后续将接入账号云同步。</p>' +
    '</form></section>';
}

/* ---- 帖子详情页（含评论楼层）---- */

function renderForumPost(postId) {
  const data = forumLoad();
  const post = data.posts.find((p) => p.id === postId);
  if (!post) {
    return '<section class="forum"><h2 class="sec-title">帖子不存在或已删除</h2>' +
      '<p class="empty-hint"><a href="#/forum">返回社区首页 →</a></p></section>';
  }
  const board = FORUM_BOARDS.find((b) => b.id === post.board);
  const repliesHtml = post.replies.length
    ? '<h2 class="sec-title">' + post.replies.length + ' 条回复</h2><ol class="forum-replies">' +
      post.replies.map((r) =>
        '<li><div class="fr-head"><strong>' + esc(r.author) + '</strong>' +
        '<small>' + forumTimeText(r.createdAt) + '</small></div>' +
        '<div class="fr-body">' + forumRichText(r.body) + '</div></li>'
      ).join('') + '</ol>'
    : '<p class="empty-hint">还没有人回复，来抢个沙发。</p>';

  return '<section class="forum" aria-label="帖子详情">' +
    '<p class="breadcrumb"><a href="#/forum">社区</a> / ' +
    '<a href="#/forum/' + esc(post.board) + '">' + esc(board ? board.name : post.board) + '</a></p>' +
    '<article class="forum-post">' +
    '<h2 class="sec-title">' + esc(post.title) + '</h2>' +
    '<div class="fp-meta"><small>' + esc(post.author) + ' · ' + forumTimeText(post.createdAt) + '</small></div>' +
    '<div class="fp-body">' + forumRichText(post.body) + '</div>' +
    '</article>' +
    repliesHtml +
    '<h2 class="sec-title">回复</h2>' +
    '<form id="forum-reply-form" class="forum-form" novalidate>' +
    '<label>你的回复<textarea id="forum-reply" rows="4" maxlength="' + FORUM_REPLY_MAX +
    '" placeholder="文明讨论，理性发言……"></textarea></label>' +
    '<p class="form-actions"><button type="submit" class="btn btn-primary">回复</button></p>' +
    '</form></section>';
}

/* ---- 渲染辅助 ---- */

/* 相对时间：3 分钟内「刚刚」、1 小时内「x 分钟前」、24h 内「x 小时前」、7 天内「x 天前」，否则日期 */
function forumTimeText(ts) {
  if (!Number.isFinite(ts)) return '';
  const diff = Date.now() - ts;
  if (diff < 60e3) return '刚刚';
  if (diff < 3600e3) return Math.floor(diff / 60e3) + ' 分钟前';
  if (diff < 86400e3) return Math.floor(diff / 3600e3) + ' 小时前';
  if (diff < 7 * 86400e3) return Math.floor(diff / 86400e3) + ' 天前';
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

/* 正文渲染：换行保留 + 转义（防 XSS，链接只做纯文本展示，不自动开外链） */
function forumRichText(s) {
  return '<p class="fr-text">' + esc(s || '').replace(/\n/g, '<br>') + '</p>';
}

/* ---- 行为绑定（事件委托：发帖 / 回复）---- */

function forumBind() {
  /* 发帖表单 */
  const form = $('#forum-new-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('#forum-title').value.trim();
      const board = $('#forum-board').value;
      const body = $('#forum-body').value.trim();
      if (!title) { toast('请填写标题'); return; }
      if (!body) { toast('请填写正文'); return; }
      const data = forumLoad();
      /* 上限保护：防 localStorage 无限膨胀（与收藏 FAV_MAX 同一思路） */
      if (data.posts.length >= FORUM_MAX_POSTS) {
        toast('本地帖子已达上限（' + FORUM_MAX_POSTS + ' 条），请先删除旧帖');
        return;
      }
      data.posts.push({
        id: forumNewId(), title, board, body,
        author: '匿名用户', createdAt: Date.now(), replies: []
      });
      forumSave(data);
      toast('发布成功，已保存到本地');
      const r = router.parse(location.hash || '#/forum');
      router.go('#/forum/' + board);
    });
  }

  /* 回复表单（详情页） */
  const replyForm = $('#forum-reply-form');
  if (replyForm) {
    replyForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const body = $('#forum-reply').value.trim();
      if (!body) { toast('回复内容不能为空'); return; }
      const id = forumCurrentPostId();
      if (!id) return;
      const data = forumLoad();
      const post = data.posts.find((p) => p.id === id);
      if (!post) { toast('帖子不存在'); return; }
      if (post.replies.length >= FORUM_MAX_REPLIES) {
        toast('该帖回复已达上限（' + FORUM_MAX_REPLIES + ' 条）');
        return;
      }
      post.replies.push({ body, author: '匿名用户', createdAt: Date.now() });
      forumSave(data);
      toast('回复成功');
      /* 重新渲染当前详情页 */
      router.go(location.hash);
    });
  }
}

/* 从当前 hash 提取帖子 id（#/forum/post/<id>） */
function forumCurrentPostId() {
  const m = (location.hash || '').match(/^#\/forum\/post\/(.+)$/);
  return m ? safeDecode(m[1]) : null;
}

/* ---- 路由分发入口（由 app.js 调用）---- */

/* head: 'forum' / 'forum-board' / 'forum-new' / 'forum-post'
   query: { board } 等 */
function renderCommunityRoute(head, parts, query) {
  let html = '';
  let navKey = 'forum';
  if (head === 'forum') {
    html = renderCommunityHome();
  } else if (head === 'forum-board') {
    html = renderForumBoard(safeDecode(parts[1] || ''));
  } else if (head === 'forum-new') {
    html = renderForumNew(query);
  } else if (head === 'forum-post') {
    html = renderForumPost(safeDecode(parts[1] || ''));
  } else {
    html = renderCommunityHome();
  }
  return { html, navKey };
}
