'use strict';
const express = require('express');
const { consortium } = require('../config');
const { getBatches, saveBatches } = require('../store');
const { trustedLedger } = require('../chainClient');

const YEAR = () => new Date().getFullYear();

/** 生成 QG-2026-0001 形式的批次溯源码，同时避开链下档案与链上历史 */
async function nextBatchId() {
  const used = new Set(getBatches().map((b) => b.batchId));
  try {
    const ledger = await trustedLedger();
    for (const block of ledger.blocks) {
      for (const tx of block.txs || []) if (tx.batchId) used.add(tx.batchId);
    }
  } catch { /* 链端未启动时仅按链下档案排重 */ }
  let seq = 1;
  while (used.has(`QG-${YEAR()}-${String(seq).padStart(4, '0')}`)) seq += 1;
  return `QG-${YEAR()}-${String(seq).padStart(4, '0')}`;
}

function batchRoutes() {
  const router = express.Router();

  router.get('/shangpin', (req, res) => {
    const keyword = (req.query.batchId || req.query.suyuanMa || '').trim();
    const list = getBatches();
    return res.json({ shuju: keyword ? list.filter((b) => b.batchId.includes(keyword) || b.productName.includes(keyword)) : list });
  });

  router.post('/shangpin', async (req, res) => {
    const body = req.body || {};
    const productCode = String(body.productCode || body.shangpinBianma || '').trim();
    const productName = String(body.productName || body.shangpinMingcheng || '').trim();
    if (!productCode || !productName) return res.status(400).json({ error: 'productCode 与 productName 为必填项' });

    const list = getBatches();
    const customId = String(body.batchId || body.suyuanMa || '').trim();
    if (customId && list.some((b) => b.batchId === customId)) {
      return res.status(409).json({ error: `溯源码 ${customId} 已存在` });
    }
    const record = {
      batchId: customId || await nextBatchId(),
      productCode,
      productName,
      origin: String(body.origin || body.yuanchandi || '').trim() || '新加坡',
      category: String(body.category || '').trim() || '跨境一般贸易',
      spec: String(body.spec || body.guige || '').trim() || '标准包装',
      declarant: String(body.declarant || '').trim() || '自贸港跨境电商',
      createdAt: new Date().toISOString()
    };
    list.push(record);
    saveBatches(list);
    return res.status(201).json({ message: '商品批次建档成功（链下档案）', shuju: record });
  });

  /** 前端下拉框：业务方与环节权限字典 */
  router.get('/jiaose', (req, res) => res.json({
    members: consortium.members.map((m) => ({ id: m.id, name: m.name, org: m.org, duty: m.duty, accent: m.accent, stages: m.stages })),
    stages: consortium.stages
  }));

  return router;
}

module.exports = { batchRoutes };
