'use strict';
/**
 * 图片 302 重定向目标白名单（P2-18 与 CSP img-src 共用唯一来源）。
 *
 * 背景：在线模式 /api/image/:id 对可信域名的真实图片做 302 重定向，
 * 其余回退本地 SVG 海报。浏览器 CSP img-src 必须放行这些域名，否则
 * 重定向图片会被整体拦截（302 通道形同虚设）。
 * ⚠ tools/serve.js 与 tools/build-dist.js 的 CSP 必须经 imageHostsCSP()
 *   生成，禁止再各自维护一份域名列表，防止两边分叉。
 */
const IMG_REDIRECT_HOSTS = [
  'gips0.baidu.com', 'gips1.baidu.com', 'gips2.baidu.com', 'gips3.baidu.com',
  'img0.baidu.com', 'img1.baidu.com', 'img2.baidu.com', 'b0.bdstatic.com', 'pic.rmb.bdstatic.com',
  'ci.xiaohongshu.com', 'sns-img-bd.xhscdn.com', 'sns-img-hw.xhscdn.com', 'sns-img-qc.xhscdn.com',
  'a.smzdm.com', 'am.smzdm.com', 'qna.smzdm.com', 'qnam.smzdm.com', 'a.zdmimg.com', 'am.zdmimg.com',
  '2c.zol-img.com.cn', 'article-fd.zol-img.com.cn', 'doc-fd.zol-img.com.cn', 'newbbs-fd.zol-img.com.cn',
  'fdn2.gsmarena.com', 'img.pconline.com.cn', 'img2.pconline.com.cn', 'img4.pconline.com.cn', 'pic.nximg.cn'
];

/* CSP img-src 片段：白名单域名以 https:// 前缀列出 */
function imageHostsCSP() {
  return IMG_REDIRECT_HOSTS.map((h) => 'https://' + h).join(' ');
}

/* 安全重定向判定：https + 白名单域名 */
function safeImageRedirect(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && IMG_REDIRECT_HOSTS.indexOf(x.hostname.toLowerCase()) !== -1;
  } catch (e) { return false; }
}

module.exports = { IMG_REDIRECT_HOSTS, imageHostsCSP, safeImageRedirect };
