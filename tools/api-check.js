/* 一次性线上 API 验证脚本 */
(async () => {
  const assert = require('node:assert/strict');
  const g = async (u) => { const r = await fetch('http://127.0.0.1:' + (process.env.PORT || 8123) + u); assert.equal(r.status, 200, u); return r.json(); };
  for (const demo of [0, 1]) {
    const [meta, results, brands] = await Promise.all(['meta','search','brands'].map(p => g('/api/' + p + '?demo=' + demo + '&pageSize=1')));
    assert.equal(meta.categories.reduce((n,c) => n + c.count, 0), results.total, '筛选计数 demo=' + demo);
    assert.deepEqual([...meta.brands].sort(), brands.items.map(b => b.name).sort());
    for (const c of meta.categories) {
      const listed = await g('/api/search?demo=' + demo + '&cat=' + encodeURIComponent(c.id) + '&pageSize=1');
      assert.equal(c.count, listed.total, '分类数量 ' + c.id + ' demo=' + demo);
      for (const leaf of c.leaves || []) {
        const exact = await g('/api/search?demo=' + demo + '&leaf=' + encodeURIComponent(leaf.id) + '&pageSize=1');
        assert.equal(leaf.count, exact.total, '细分数量 ' + leaf.id + ' demo=' + demo);
      }
    }
    const directory = await g('/api/brands?demo=' + demo);
    for (const b of directory.items) {
      const found = await g('/api/search?demo=' + demo + '&brand=' + encodeURIComponent(b.name) + '&pageSize=1');
      assert.equal(b.count, found.total, '品牌数量 ' + b.name + ' demo=' + demo);
    }
  }
  /* 评分字段数值契约：bulk 旧数据曾存 toFixed 字符串，前端 fmtScore 只认 number（显示 –） */
  for (const demo of [0, 1]) {
    const bb = await g('/api/search?demo=' + demo + '&source=bulk&pageSize=3');
    if (demo === 1) assert.ok(bb.items.length > 0, 'demo=1 应能查到 bulk 样本');
    for (const it of bb.items) {
      assert.equal(typeof it.score, 'number', 'bulk score 数值类型 demo=' + demo + ' id=' + it.id);
      assert.equal(typeof it.userScore, 'number', 'bulk userScore 数值类型 demo=' + demo + ' id=' + it.id);
    }
    if (bb.items.length) {
      const bd = await g('/api/product/' + encodeURIComponent(bb.items[0].id));
      assert.equal(typeof bd.score, 'number', 'bulk 详情 score 数值类型 demo=' + demo);
    }
  }
  const m = await g('/api/meta');
  console.log('meta: total=' + m.total.toLocaleString(), 'curated=' + m.curated, 'bulk=' + m.bulk.toLocaleString(),
    '大类=' + m.tree.groups, '品类=' + m.tree.bases, '细分=' + m.tree.leaves, '品牌=' + m.brands.length);

  let t = Date.now();
  const s = await g('/api/search?q=' + encodeURIComponent('Zigbee 人体传感器') + '&pageSize=3');
  console.log('search[Zigbee 人体传感器]: total=' + s.total.toLocaleString() + ' (' + (Date.now() - t) + 'ms)');
  s.items.forEach((p) => console.log('  -', p.name, '|', p.brand, '|', p.categoryName || p.category, '| ¥' + p.price, '| 评分', p.score));

  t = Date.now();
  const s2 = await g('/api/search?cat=sensor&pageSize=1');
  console.log('search[cat=sensor]: total=' + s2.total.toLocaleString() + ' (' + (Date.now() - t) + 'ms)');

  const s3 = await g('/api/search?leaf=sensor-th-zigbee&pageSize=1');
  console.log('search[leaf=sensor-th-zigbee]: total=' + s3.total.toLocaleString());

  const s4 = await g('/api/search?q=sony&pageSize=1');
  console.log('search[sony]: total=' + s4.total.toLocaleString());

  const s5 = await g('/api/search?q=' + encodeURIComponent('显卡 RTX') + '&pageSize=2');
  console.log('search[显卡 RTX]: total=' + s5.total.toLocaleString());

  t = Date.now();
  const example = s.items[0] || (await g('/api/search?pageSize=1')).items[0];
  assert.ok(example, '至少有一款可查的产品');
  const p = await g('/api/product/' + encodeURIComponent(example.id));
  console.log('详情载入(' + (Date.now() - t) + 'ms):', p.name, '| specs=' + p.specs.length + '行', '| pros=' + p.pros.length, '| review=' + (p.review ? 'ok' : '缺失'));

  const c = await g('/api/categories');
  console.log('categories: ' + c.groups.length + ' 大类, 例:', c.groups[0].name, '→', c.groups[0].bases[0].name,
    '(' + c.groups[0].bases[0].count + ' 款,', c.groups[0].bases[0].leaves.length, '细分)');

  const r = await g('/api/ranking?cat=gpu&pageSize=2');
  console.log('ranking[cat=gpu]: total=' + r.total.toLocaleString());

  const rl = await g('/api/related?id=' + encodeURIComponent(example.id));
  console.log('related: ' + rl.items.length + ' 条');

  const su = await g('/api/suggest?q=esp32');
  console.log('suggest[esp32]: ' + su.items.length + ' 条');

  // 随机 20 条详情完整性抽查
  const big = await g('/api/search?pageSize=20&sort=new');
  let ok = 0, bad = 0;
  for (const it of big.items) {
    const full = await g('/api/product/' + it.id);
    if (full && full.specs && full.review && full.pros && typeof full.score === 'number') ok++; else bad++;
  }
  console.log('按年份排序的详情抽查: ok=' + ok + ' bad=' + bad);
  assert.equal(bad, 0);
})();
