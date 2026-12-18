'use strict';
const express = require('express');
const { consortium, members } = require('../config');
const { callNode, inspectNetwork, trustedLedger } = require('../chainClient');
const { getBatches, getDocuments } = require('../store');

function systemRoutes() {
  const router = express.Router();

  router.get('/jiankang', (req, res) => res.json({
    zhuangtai: 'ok',
    service: '琼港链 · 自贸港跨境商品溯源存证业务后端',
    chainId: consortium.chainId,
    consensus: consortium.consensus.algorithm,
    members: consortium.members.length,
    timestamp: new Date().toISOString()
  }));

  router.get('/jiedian/zhuangtai', async (req, res) => {
    try { res.json(await inspectNetwork()); }
    catch (err) { res.status(503).json({ error: err.message }); }
  });

  router.post('/jiedian/tongbu/:juese', async (req, res) => {
    const key = (req.params.juese || '').trim();
    const member = members[key] || consortium.members.find((m) => m.name === key || m.nodeName === key);
    if (!member) return res.status(400).json({ error: `未知联盟节点: ${key}` });
    try {
      const result = await callNode(member, '/consensus/sync', { method: 'POST' });
      return res.json({ message: result.message, nodeId: member.id, nodeName: member.name, ...result });
    } catch (err) {
      return res.status(502).json({ error: `${member.name} 同步失败: ${err.message}` });
    }
  });

  router.get('/jiedian/qukuai', async (req, res) => {
    try {
      const ledger = await trustedLedger();
      return res.json({
        sourceNode: ledger.sourceNode,
        sourceName: ledger.sourceName,
        chainValid: ledger.chainValid,
        height: ledger.blocks.length - 1,
        blocks: ledger.blocks
      });
    } catch (err) { return res.status(503).json({ error: err.message }); }
  });

  /** 供前端与报告展示的链架构自描述接口 */
  router.get('/lian/jiegou', (req, res) => res.json({
    chainId: consortium.chainId,
    chainName: consortium.chainName,
    version: consortium.version,
    consensus: consortium.consensus,
    blockStructure: {
      header: ['chainId', 'version', 'height', 'prevHash', 'merkleRoot', 'txCount', 'timestamp', 'proposer', 'round'],
      txs: '业务交易数组（Ed25519 角色签名 + 环节权限）',
      endorsements: '联盟成员对区块头的背书签名数组',
      hash: 'sha256(区块头确定性序列化)'
    },
    txStructure: ['txId', 'chainId', 'type', 'batchId', 'productCode', 'productName', 'stage', 'stageLabel', 'actor', 'org', 'location', 'docName', 'docHash', 'remark', 'timestamp', 'publicKey', 'signature'],
    members: consortium.members,
    stages: consortium.stages
  }));

  router.get('/tongji', async (req, res) => {
    try {
      const [network, ledger] = await Promise.all([inspectNetwork(), trustedLedger()]);
      let txCount = 0; let docAnchorCount = 0;
      for (const block of ledger.blocks) {
        for (const tx of block.txs || []) { txCount += 1; if (tx.docHash) docAnchorCount += 1; }
      }
      return res.json({
        height: ledger.blocks.length - 1,
        blockCount: ledger.blocks.length,
        txCount,
        docAnchorCount,
        batchCount: getBatches().length,
        offChainDocs: getDocuments().length,
        onlineNodes: network.onlineCount,
        consensusOk: network.consensusOk
      });
    } catch (err) { return res.status(503).json({ error: err.message }); }
  });

  return router;
}

module.exports = { systemRoutes };
