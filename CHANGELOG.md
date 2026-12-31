# CHANGELOG

## v1.5.0 — 2026-12-31

**定位升级 + 数码社区种子模块（论坛骨架）落地。**

- **定位收敛（`POSITION.md`）**：从泛「数码百科」升级为「**数码产品数字博物馆 + 数码社区**」，明确三层路线——①数字博物馆（已建成）→ ②数码媒体（P1 建设）→ ③数码社区（P2 建设，本轮起步）。确定核心价值主张：全、真、懂、聊；划定不做清单（电商导购返利、厂商软文、泛科技八卦）与质量诚信红线（数据可溯源、UGC 审核、商业化不损价值主张）。
- **数码社区种子模块（`js/community.js`）**：对标知乎/虎扑的垂类论坛骨架，落地 8 个板块（手机/笔记本/相机影像/音频/外设键鼠/可穿戴/综合讨论/求助选购），支持发帖（标题/板块/正文）、帖子列表、详情、楼层回复。
  - **本地持久化**：`localStorage` 存储（键 `rlwj:forum`），带数据模型损坏容错（字段缺失/类型不符自动剔除，`posts` 非数组回退为空）。
  - **安全**：标题/正文/回复全部经 `esc` 转义，**杜绝 XSS**（脚本标签、onerror 图片均转义为纯文本）。
  - **上限保护**：帖子 ≤100、单帖回复 ≤30、标题 ≤100 字、正文 ≤4000 字，防 localStorage 无限膨胀（与收藏 `FAV_MAX` 同一思路）。
  - **接入**：`index.html` 顶栏新增「社区」导航入口，`js/app.js` 路由分发新增 `forum/forum-board/forum-new/forum-post` 四个分支，`css/style.css` 追加社区样式（响应式）。
- **文档升级**：README 标题与功能描述升级为「数字博物馆与社区」，CHANGELOG 记录本次升级，定位纲领独立成文。

> 验证门禁：smoke 43/43 · 社区自测 12/12（板块/发帖/回复/XSS/兜底/容错）· docs-assert 待复跑

## v1.4.0 — 2026-12-26

第六至八轮「零容忍」对抗式审查修复批次（累计新增 16 项真实缺陷，均经复现验证、过门禁、推送 GitHub）。

**第六轮 · 渲染空态与数值守卫（13 项）**
- **空态守卫（11 处）**：`js/pages.js` + `js/components.js` 对 `year`/`name`/`brand`/`summary`/`priceText`/`categoryName`/媒体标题/笔记评分等字段加 `!= null` 兜底，上游数据缺失时不再渲染空白区或空徽章。
- **数值守卫（2 处）**：`js/util.js` 的 `fmtScore`/`fmtNum` 增加 `Number.isFinite` 校验，`NaN`/`Infinity` 兜底为 `–`/空串，杜绝 `NaN/10` 可见文本。

**第七轮 · SEO 一致性与增量导入（3 项）**
- **SEO canonical 防重复内容**：`js/app.js` 新增 `setCanonical()`，产品详情页 canonical 指向预渲染页 `p/{id}.html`，消除 SPA 深链与静态页的重复内容信号。
- **增量导入 merge 模式**：`tools/import.js` 新增 `--merge`，追加新 id、已存在 id 跳过并告警（保留原值），支持分批增量导入同品类。
- **api-check 字段名修正**：`tools/api-check.js` 搜索日志 `p.subcat` → `p.categoryName`，修正误导性 `undefined` 输出。

**第八轮 · 构建确定性与存储边界（2 项，本轮）**
- **构建确定性**：`tools/import.js` 默认输出文件名去掉 `Date.now()` 时间戳，同 category 导入文件名稳定，构建可复现。
- **收藏上限保护**：`js/util.js` 新增 `FAV_MAX: 200`，`js/state.js` `toggleFav` 超限拒绝并提示，防无限累积触发 localStorage 配额满导致静默丢失。

> 验证门禁：smoke 43/43 · audit-dist 5/5 · api-check EXIT=0 · docs-assert EXIT=0

## v1.3.0 — 2026-11-21

第五轮「零容忍」审查（共 109 项：P1×9 / P2×39 / P3×61）修复批次，按六大类归纳（不逐条罗列）：

- **P1 阻断 / 隐私**：skip-link 跳入 404、品牌卡片整页透明、真实部署缺失安全响应头、图片热链第三方主机泄露访问行为、合成样本年代—规格事实错误、口碑来源标注误用到随机样本；CI 部署门禁与 bulk 导出的原子性也纳入处理。
- **数据可信**：统计快照与实算对齐（叶子数 1,029→1,646，随树外 `catLeaf` 修正而变化）、演示覆盖口径改按实测 106 品类 / 584 品牌（全库 106 / 657）、生成器种子溯源与规格值域自检、品牌别名与树外 `catLeaf` 修正（2,262 条）、年代—规格矛盾（2,647 条）与 pcpart 类型串味（613 条）全量重生成归零；`stats --check` 从 4 项扩到 10 项全字段校验。
- **工程链**：新增 root 仓库结构说明与 bulk 来源标注、部署打包显式排除 4.7 GB bulk 与 `.git*` / `dist` / 隧道文件、新增 `.gitignore` 收口敏感文件、Node 版本统一 ≥20、构建步骤去重预渲染并明确 `SITE_URL` 时机。
- **无障碍**：导航地标命名、表单可访问名称、重渲染焦点恢复、空态语义标题、对比度与命中区等修复。
- **SEO**：预渲染图片回填、同名产品去重、feed 时间语义与排序修正、sitemap 字段补全、双远程发布的 canonical 归属说明。
- **安全纵深**：媒体链接协议白名单、图标转义、接口排序键白名单、开放重定向收敛、静态 API 开关与 CSP 加固。

> 本条目为分类概述；逐条修复与回归断言见第五轮审查报告及对应源码改动。

### v1.3.1 — 2026-11-21（协作教训机制化）

- **新增 `tools/docs-assert.js`**：把「文档数字」变成可执行断言。三条改进：
  1. **单一来源**：全部基准值从 `data/` 实算（产品/品牌/品类/叶子/图片/测评复用 `stats.js`；
     品类树 16/106/2,284 取 `data/categories.js` 自带 `stats`；演示覆盖 584 品牌独立全量扫描
     `data/gen/*.js`），脚本内无任何硬编码基准数字。
  2. **全文档覆盖**：README / dist-README / DEPLOY / package.json 统一纳入断言，
     替代旧 `stats.js --check` 只校验单份 README 的「单点假绿」。
  3. **过期数字黑名单**：`1,035` / `1,029` / `1,021` / `105 品类` / `2,279` 等已被推翻的旧值
     一旦重新出现在现状描述型文档中即报错（CHANGELOG 作为历史记录豁免）。
     同时自动识别源码树 / `dist` 产物两种文件布局，产物内不会因缺 `package.json` 误报。
- **`tools/stats.js` 改为可导入模块**：`require.main === module` 守卫，CLI 行为不变，
  避免下游门禁重复实现第二套口径（两套口径即漂移温床）。
- **门禁接入**：`package.json` 增 `docs:assert`；`ci.yml` check job、`pages.yml` build job
  各增一步；`tools/audit-dist.js` 由四件套扩为五项（产物侧同跑）。
- **教训沉淀**：README 明确「数据 → 重跑生成 → 一次性改文档 → 跑 docs-assert」的顺序，
  禁止在数据未定稿时并行写死统计数字。
- **构建可复现性（真实缺陷）**：收录时间 `catalogDate()` 曾以构建时刻为锚，导致数据零变化时
  每次构建 346 条 `pubDate` 全体漂移；`feed.lastBuildDate` 用 `new Date()`、`sitemap.lastmod`
  用构建当天日期，同样产生无意义 diff 并让产物不可复现。改为固定纪元锚点 + 
  `SOURCE_DATE_EPOCH → git HEAD 提交日期 → 内容纪元` 三级回退，实测连续两次构建
  `feed.xml` / `sitemap.xml` 字节一致。
- **发布链路**：新增 `tools/push-gitee.sh`（`npm run push:gitee` / `push:gitee:status`），
  推送前自动体检本地/远端 HEAD 与 SSH 注册状态，凭证过期时给出 SSH 与 HTTPS 两条可操作修复路径；
  DEPLOY 增补「OAuth token 过期」专节，说明「`ls-remote` 成功 ≠ 有写权限」的误判陷阱。

## v1.2.0 — 2026-11-16

第二轮审查报告（N1–N17）与第一轮遗留问题修复批次：

### 架构
- **app.js 模块化拆分（问题 40）**：2,232 行 IIFE 单体 → 7 个经典脚本模块
  （util→data→state→router→components→pages→app 按依赖序加载），
  不用 ES module 以保留 file:// 双击即开特性；smoke-test 同步多文件加载器
- **冷启动重构（N3）**：首屏只载 35 片（26 精选 + 9 enrich），演示轻索引 5.4MB
  改为开演示开关/访问演示产品时按需装载（ensureBulk 状态机）
- **统计口径单源（N9）**：manifest.stats 由 build-manifest.js 全量实算，
  首页/品类页/关于页/品牌页/og/README 全部引用同一数字

### 数据质量
- **演示数据 pros/cons 组合全局去重（N8）**：采样互不重复条目 + 组合 key 80 次
  重试 + 品类池∪通用池扩容（C(24,3)=2,024 组合/品类），重复 1,370 组 → 0
- stats.js 合并 enrich 图片/测评口径（curatedImages 10→1,025、mediaLinks 11→38）（N6）
- static-audit 新增 index.html DOM 断言 + 轻索引与 gen 分片交叉校验（N7）

### 可信度
- **图片本地化（N17）**：1,021 张精选产品图镜像到 img/（110MB），
  url→本地路径覆盖表（data/enrich-local.js），热链防盗链失效不再全站开天窗；
  预渲染页 og:image/图片引用转站内绝对 URL
- **测评兜底诚实标注（问题 13）**：媒体链接缺失时统一「🔎 全网搜索直达」，
  不再冒充机构/媒体/社区分组
- **JSON-LD 诚实化（N5）**：移除 aggregateRating 冒充用户聚合，改 Review schema
  （author=日理万机编辑部）；预渲染页补充主客观评测摘要/优缺点/参数表（N15）
- og/twitter description 与实际统计口径对齐（N15）

### 交互与可访问性
- **收藏导出（问题 30）**：收藏/对比支持导出 JSON、分享链接 #/favorites?ids= 导入、
  对比页导出
- 表格 sticky 修复（N4，border-collapse→separate）；卡片嵌套交互修复（N13，
  标题改真实链接）；对比表 th scope 语义（N16）；点击目标 ≥44px（N14）
- 浅色主题渐变文字对比度 ≥3.3:1（N10）；skip-link 转义引号修复（N1）；
  单一 footer（N11）；menu-toggle aria-expanded/aria-controls（N12）
- README 校准：移除「200 万+ SKU」过期宣称，文档结构与实际文件对齐

## v1.1.0 — 2026-11-12

前端审查报告（46 项）修复批次：

### 加载架构
- bulk 演示数据改走轻索引（data/index.js）+ 按需懒加载，首屏请求从 147 降到 ~30（问题 3）
- 分片加载失败自动重试 1 次 + toast 提示 + 控制台 warn + 诊断计数（问题 6）
- 加载进度实时刷新（问题 3 遗留）

### 数据质量
- 新版 bulk 生成器 gen-bulk-v2.js：按品类 kind 模板生成规范参数/价格/命名，
  杜绝参数沙拉、"Brand Brand" 摘要、品类词产品名；带 provenance（种子/生成器/schema）（问题 21/45）
- 统计口径单源 tools/stats.js，README 数字由脚本校验（问题 12/37）

### 可信度
- 演示数据默认隐藏 + 全局开关 + 全 surface 统一 badge + 统计口径分离（问题 4）

### 交互
- 时间线年份可展开全年（问题 27）；分页页码窗口 + 跳页（问题 26）
- 对比「只看差异」+ 跨品类提示 + 分享链接 #/compare?ids=（问题 22/30）
- 清空收藏/对比/最近搜索、删除笔记均可 5 秒撤销（问题 31）
- 排行榜表头按钮化，键盘可排序（问题 10）

### 可访问性
- skip link、aria-live 路由播报、combobox/listbox、菜单 aria-expanded、
  卡片 Space 激活、缩略图可聚焦、奖牌读屏文本（问题 17/32）

### 主题与存储
- 默认跟随系统深浅色，手动切换后记忆（问题 28）
- 多标签收藏/对比/主题/笔记同步（storage 事件）（问题 28）
- localStorage 前缀统一 rlwj:*，旧键自动迁移（问题 29）

### SEO
- 精选 346 条预渲染真实路径 /p/<id>.html + JSON-LD Product + canonical/og（问题 18）
- sitemap.xml 重写收录预渲染页；feed.xml RSS 更新通道（问题 46）
- 评价改名「我的本机笔记」并披露存储位置；评分不再预选（问题 14）

### 性能
- 静态装饰动画只播一次，扫光改悬停触发；backdrop-filter 限头部/弹层（问题 24）
- 首页榜单/品类卡片截断 + 查看全部（问题 25）
- img 带 width/height 防布局偏移（问题 34）

### 工程化
- CI 四件套（validate / stats --check / smoke / static-audit）（问题 39）
- 诊断面板（分片成功/失败、图片降级计数）（问题 42）
- CONFIG 集中配置收口魔法数字（问题 41）
- 打印样式（问题 33）；图片本地化工具 tools/localize-images.js（问题 20）
- 仓库补 tools/、DEPLOY.md、LICENSE、CHANGELOG（问题 19/44）

## v1.0.0 — 2026-11-11

- 初始静态站：10,346 产品（346 精选 + 10,000 演示）/ 106 品类 / 656 品牌
- 搜索/筛选/品牌细分/对比/收藏/时间线/排行榜
- Phase 0 硬伤修复（图集缩略图、表格横滑、404 归零、对比度 AA 等）
