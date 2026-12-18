'use strict';
const express = require('express');
const { consortium, members } = require('../config');
const { getBatches } = require('../store');
const { trustedLedger, submitTransaction } = require('../chainClient');
const { signBusinessEvent, verifyBusinessEvent } = require('../signer');

function traceRoutes() {
  const router = express.Router();

  /** 流转事件上链：建档校验 → 角色权限 → 私钥签名 → 联盟链 EPoA 共识出块 */
  router.post('/suyuan/shijian', async (req, res) => {
    const body = req.body || {};
    const batchId = String(body.batchId || body.suyuanMa || '').trim();
    const actor = String(body.actor || body.caozuoJuese || '').trim();
    const stage = String(body.stage || body.huanjie || '').trim();
    const location = String(body.location || body.didian || '').trim();
    if (!batchId || !actor || !stage || !location) {
      return res.status(400).json({ error: 'batchId、actor、stage、location 均为必填项' });
    }
    const member = members[actor];
    if (!member) return res.status(400).json({ error: `未知业务方: ${actor}` });
    if (!member.stages.includes(stage)) {
      return res.status(403).json({ error: `越权拦截：${member.name} 无权提交「${consortium.stages[stage] || stage}」` });
    }
    const batch = getBatches().find((b) => b.batchId === batchId);
    if (!batch) return res.status(404).json({ error: `批次 ${batchId} 未建档，请先完成商品批次建档` });

    const payload = {
      txId: `TX-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
      type: 'CUSTODY_EVENT',
      batchId,
      productCode: batch.productCode,
      productName: batch.productName,
      stage,
      actor,
      org: member.org,
      location,
      docName: String(body.docName || '').trim(),
      docHash: String(body.docHash || '').trim(),
      remark: String(body.remark || body.beizhu || '').trim(),
      timestamp: Date.now()
    };

    let signedTx;
    try { signedTx = signBusinessEvent(payload); }
    catch (err) { return res.status(500).json({ error: `交易签名失败: ${err.message}` }); }

    try {
      const result = await submitTransaction(actor, signedTx);
      return res.status(201).json({
        message: '流转事件已通过联盟链背书共识上链',
        proposerNode: member.name,
        endorsementCount: result.endorsementCount,
        block: result.block,
        tx: signedTx
      });
    } catch (err) {
      return res.status(502).json({ error: `上链失败: ${err.message}` });
    }
  });

  /** 按溯源码聚合全链交易，形成商品跨境流转时间轴 */
  router.get('/suyuan/:batchId', async (req, res) => {
    const batchId = (req.params.batchId || '').trim();
    if (!batchId) return res.status(400).json({ error: 'batchId 不能为空' });
    let ledger;
    try { ledger = await trustedLedger(); }
    catch (err) { return res.status(503).json({ error: err.message }); }

    const batch = getBatches().find((b) => b.batchId === batchId) || null;
    const timeline = [];
    for (const block of ledger.blocks) {
      for (const tx of block.txs || []) {
        if (tx.batchId !== batchId) continue;
        const check = verifyBusinessEvent(tx);
        timeline.push({
          height: block.header.height,
          blockHash: block.hash,
          prevHash: block.header.prevHash,
          merkleRoot: block.header.merkleRoot,
          proposer: block.header.proposer,
          endorsementCount: (block.endorsements || []).length,
          blockTime: block.header.timestamp,
          txId: tx.txId,
          stage: tx.stage,
          stageLabel: consortium.stages[tx.stage] || tx.stageLabel || tx.stage,
          actor: tx.actor,
          actorName: (members[tx.actor] || {}).name || tx.actor,
          org: tx.org,
          location: tx.location,
          docName: tx.docName,
          docHash: tx.docHash,
          remark: tx.remark,
          timestamp: tx.timestamp,
          signatureValid: check.verified,
          signatureNote: check.note
        });
      }
    }
    if (!batch && timeline.length === 0) return res.status(404).json({ error: `未找到 ${batchId} 的档案或链上记录` });
    timeline.sort((a, b) => a.timestamp - b.timestamp || a.height - b.height);

    return res.json({
      batchId,
      product: batch || {
        batchId, productCode: timeline[0] ? '' : '', productName: timeline[0] ? '' : '',
        origin: '链上直录记录'
      },
      chain: { sourceNode: ledger.sourceNode, sourceName: ledger.sourceName, chainValid: ledger.chainValid, height: ledger.blocks.length - 1 },
      timeline,
      stats: {
        events: timeline.length,
        docAnchors: timeline.filter((t) => t.docHash).length,
        verified: timeline.filter((t) => t.signatureValid === true).length,
        participants: [...new Set(timeline.map((t) => t.actor))]
      }
    });
  });

  return router;
}

module.exports = { traceRoutes };
