'use strict';
const cfg = require('../consortium.json');
const { sha256, stableStringify, merkleRoot } = require('./crypto');
const { txDigest } = require('./txRules');

const GENESIS_TIME = 1735689600000; // 2025-01-01T00:00:00Z，全网固定，保证创世块一致

/**
 * 区块数据结构（与 PoW 链不同，本联盟链为「区块头 + 交易列表 + 背书签名列表」）
 * header: { chainId, version, height, prevHash, merkleRoot, txCount, timestamp, proposer, round }
 * txs: 业务交易数组
 * endorsements: 联盟成员对区块头的 Ed25519 背书
 * hash: sha256(header 的确定性序列化)
 */
function headerDigest(header) {
  return sha256(stableStringify(header));
}

function buildHeader({ height, prevHash, txs, proposer, timestamp, round }) {
  return {
    chainId: cfg.chainId,
    version: cfg.version,
    height,
    prevHash,
    merkleRoot: merkleRoot(txs.map(txDigest)),
    txCount: txs.length,
    timestamp,
    proposer,
    round
  };
}

function createGenesis() {
  const header = {
    chainId: cfg.chainId,
    version: cfg.version,
    height: 0,
    prevHash: '0'.repeat(64),
    merkleRoot: sha256(`${cfg.chainId}|genesis`),
    txCount: 0,
    timestamp: GENESIS_TIME,
    proposer: 'consortium',
    round: 0
  };
  return { header, txs: [], endorsements: [], hash: headerDigest(header) };
}

function createBlock({ prevBlock, txs, proposer, timestamp = Date.now() }) {
  const header = buildHeader({
    height: prevBlock.header.height + 1,
    prevHash: prevBlock.hash,
    txs,
    proposer,
    timestamp,
    round: prevBlock.header.height + 1
  });
  return { header, txs, endorsements: [], hash: headerDigest(header) };
}

module.exports = { GENESIS_TIME, headerDigest, buildHeader, createGenesis, createBlock };
