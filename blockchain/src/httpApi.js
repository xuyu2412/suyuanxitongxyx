'use strict';
const express = require('express');
const cors = require('cors');
const cfg = require('../consortium.json');
const { headerDigest } = require('./block');
const { merkleRoot } = require('./crypto');
const { txDigest, checkTransaction, makeEndorsement, verifyEndorsement } = require('./txRules');
const { proposeAndCommit, syncFromPeers } = require('./consensus');
const { peersOf } = require('./network');

function candidateProblem(ctx, block) {
  const h = block && block.header;
  if (!h || !Array.isArray(block.txs)) return '候选区块结构不完整';
  if (headerDigest(h) !== block.hash) return '候选区块头哈希校验失败';
  if (h.height !== ctx.ledger.head.header.height + 1) return `候选区块高度 ${h.height} 与本节点账本不同步`;
  if (h.prevHash !== ctx.ledger.head.hash) return '候选区块父哈希与本节点账本不同步';
  if (h.merkleRoot !== merkleRoot(block.txs.map(txDigest))) return '候选区块 Merkle 根不匹配';
  for (const tx of block.txs) {
    const reason = checkTransaction(tx, ctx.registry);
    if (reason) return reason;
  }
  return null;
}

function startNodeApi(ctx) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '4mb' }));

  app.get('/chain/info', (req, res) => {
    const check = ctx.ledger.validateChain();
    res.json({
      nodeId: ctx.node.id,
      nodeName: ctx.node.name,
      org: ctx.node.org,
      duty: ctx.node.duty,
      accent: ctx.node.accent,
      port: ctx.node.port,
      chainId: cfg.chainId,
      consensus: cfg.consensus.algorithm,
      quorum: cfg.consensus.quorum,
      totalMembers: cfg.consensus.total,
      height: ctx.ledger.height,
      blockCount: ctx.ledger.chain.length,
      headHash: ctx.ledger.head.hash,
      valid: check.valid,
      invalidIndex: check.index,
      reason: check.reason,
      peers: peersOf(ctx.node.id).map((m) => ({ id: m.id, name: m.name, port: m.port }))
    });
  });

  app.get('/chain/blocks', (req, res) => res.json(ctx.ledger.blocks));

  app.get('/chain/validate', (req, res) => res.json(ctx.ledger.validateChain()));

  app.get('/chain/stages', (req, res) => res.json({
    stages: cfg.stages,
    members: cfg.members.map((m) => ({ id: m.id, name: m.name, org: m.org, duty: m.duty, stages: m.stages }))
  }));

  /** 业务后端提交已签名交易 → 发起一轮 EPoA 背书共识 */
  app.post('/chain/tx', async (req, res) => {
    const tx = req.body && req.body.tx;
    if (!tx) return res.status(400).json({ error: '缺少 tx 交易载荷' });
    try {
      const result = await proposeAndCommit(ctx, tx);
      return res.status(201).json(result);
    } catch (err) {
      const code = err.code || 500;
      console.error(`[${ctx.node.id}] 上链被拒:`, err.message);
      return res.status(code).json({ error: err.message });
    }
  });

  /** 背书阶段：校验候选区块并对区块头签名 */
  app.post('/consensus/prepare', (req, res) => {
    const block = req.body && req.body.block;
    const problem = candidateProblem(ctx, block);
    if (problem) return res.status(409).json({ error: `拒绝背书: ${problem}` });
    return res.json({ endorsement: makeEndorsement(ctx.identities, ctx.node.id, block), signer: ctx.node.id });
  });

  /** 提交阶段：验证背书法定人数后追加区块 */
  app.post('/consensus/commit', (req, res) => {
    const block = req.body && req.body.block;
    const problem = candidateProblem(ctx, block);
    if (problem) return res.status(409).json({ error: problem });
    const seen = new Set();
    let count = 0;
    for (const item of block.endorsements || []) {
      if (!item || seen.has(item.signer) || !verifyEndorsement(ctx.registry, item, block)) {
        return res.status(403).json({ error: '区块含无效背书签名' });
      }
      seen.add(item.signer);
      count += 1;
    }
    if (count < cfg.consensus.quorum) return res.status(403).json({ error: `背书不足 ${count}/${cfg.consensus.quorum}` });
    try {
      ctx.ledger.append(block);
      return res.json({ accepted: true, height: ctx.ledger.height });
    } catch (err) {
      return res.status(409).json({ error: err.message, height: ctx.ledger.height });
    }
  });

  app.post('/consensus/sync', async (req, res) => {
    try {
      const result = await syncFromPeers(ctx);
      return res.json({ message: `同步完成，当前高度 ${result.height}`, ...result });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  app.use((err, req, res, next) => {
    if (!err) return next();
    return res.status(400).json({ error: err.message });
  });

  const server = app.listen(ctx.node.port, '127.0.0.1', () => {
    console.log(`[${ctx.node.id}] ${ctx.node.name} 联盟节点就绪 → http://127.0.0.1:${ctx.node.port}`);
  });
  return server;
}

module.exports = { startNodeApi };
