'use strict';
/** 全流程联调：建档 → 四方流转上链 → 单证存证验真 → 溯源时间轴 → 账本校验 */
const BASE = 'http://127.0.0.1:4000/api';

async function api(route, options = {}) {
  const response = await fetch(`${BASE}${route}`, {
    method: options.method || 'GET',
    headers: options.form ? undefined : { 'Content-Type': 'application/json' },
    body: options.form || (options.body === undefined ? undefined : JSON.stringify(options.body))
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${route} → ${response.status} ${data.error || JSON.stringify(data)}`);
  return data;
}

async function main() {
  console.log('=== 1. 健康检查 ===');
  console.log(await api('/jiankang'));

  console.log('=== 2. 节点状态巡检 ===');
  const network = await api('/jiedian/zhuangtai');
  console.log(`在线 ${network.onlineCount}/4，全网一致 ${network.consensusOk}`);
  network.nodes.forEach((n) => console.log(`  ${n.nodeName}: ${n.online ? `高度 ${n.height} 校验 ${n.valid}` : '离线'}`));

  console.log('=== 3. 商品批次建档 ===');
  const created = await api('/shangpin', { method: 'POST', body: {
    productCode: 'SG-COFFEE-250G', productName: '新加坡进口精品咖啡豆', origin: '新加坡', spec: '250g/袋'
  }});
  const batchId = created.shuju.batchId;
  console.log(' ', batchId, created.shuju.productName);

  console.log('=== 4. 四方流转事件上链（EPoA 背书共识）===');
  const events = [
    { actor: 'supplier', stage: 'origin_filing', location: '新加坡裕廊加工厂', remark: '原产地证明与原厂检验报告已核验' },
    { actor: 'carrier', stage: 'sea_transport', location: '新加坡港 → 海口秀英港', remark: '集装箱 COSU6382147，在途温度 22℃' },
    { actor: 'bonded', stage: 'bonded_inbound', location: '海口综合保税区 3 号仓', remark: '保税入库，仓单号 WH-2026-0318' },
    { actor: 'customs', stage: 'inspection_release', location: '海口海关查验场', remark: '报关单审核通过，检疫合格准予放行' }
  ];
  for (const event of events) {
    const result = await api('/suyuan/shijian', { method: 'POST', body: { batchId, ...event } });
    console.log(`  区块 #${result.block.header.height} | ${result.block.header.proposer} | 背书 ${result.endorsementCount}/4 | ${result.block.hash.slice(0, 16)}…`);
  }

  console.log('=== 5. 单证存证与验真 ===');
  const form = new FormData();
  form.append('wenjian', new Blob(['琼港链进口报关单 | 批次 ' + batchId + ' | 结论: 检疫合格准予放行'], { type: 'text/plain' }), 'baoguandan.txt');
  const doc = await api('/danzheng/shangchuan', { method: 'POST', form });
  console.log('  存证指纹:', doc.shuju.docHash.slice(0, 24) + '…');
  const anchored = await api('/suyuan/shijian', { method: 'POST', body: {
    batchId, actor: 'customs', stage: 'declaration_review', location: '海口海关审单中心',
    docName: doc.shuju.docName, docHash: doc.shuju.docHash, remark: '报关单 SHA-256 指纹锚定上链'
  }});
  console.log(`  指纹锚定区块 #${anchored.block.header.height}`);
  const checkForm = new FormData();
  checkForm.append('batchId', batchId);
  checkForm.append('wenjian', new Blob(['琼港链进口报关单 | 批次 ' + batchId + ' | 结论: 检疫合格准予放行'], { type: 'text/plain' }), 'baoguandan.txt');
  console.log('  原件验真:', (await api('/danzheng/heyan', { method: 'POST', form: checkForm })).message);

  console.log('=== 6. 溯源时间轴 ===');
  const trace = await api(`/suyuan/${batchId}`);
  console.log(`  共 ${trace.stats.events} 条记录，验签通过 ${trace.stats.verified}，单证锚点 ${trace.stats.docAnchors}`);

  console.log('=== 7. 账本校验与统计 ===');
  const ledger = await api('/jiedian/qukuai');
  console.log(`  高度 ${ledger.height}，块数 ${ledger.blocks.length}，链有效 ${ledger.chainValid}`);
  console.log('  统计:', await api('/tongji'));
  console.log('\n=== 联调通过，系统可正常运行 ===');
}

main().catch((err) => { console.error('联调失败:', err.message); process.exitCode = 1; });
