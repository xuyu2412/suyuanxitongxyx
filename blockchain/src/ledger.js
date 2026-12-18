'use strict';
const fs = require('fs');
const path = require('path');
const cfg = require('../consortium.json');
const { createGenesis, headerDigest } = require('./block');
const { merkleRoot } = require('./crypto');
const { txDigest, checkTransaction, verifyEndorsement } = require('./txRules');

/**
 * 联盟链账本：持久化、整链校验、最长有效链替换、按批次检索交易。
 * 与工作量证明链的区别：合法性由「区块头哈希 + Merkle 根 + 背书法定人数」共同决定。
 */
class Ledger {
  constructor(nodeId, registry) {
    this.nodeId = nodeId;
    this.registry = registry;
    this.file = path.join(__dirname, '..', 'data', `ledger-${nodeId}.json`);
    this.chain = [createGenesis()];
    this.load();
  }

  get height() { return this.chain.length - 1; }
  get head() { return this.chain[this.chain.length - 1]; }
  get blocks() { return this.chain; }

  load() {
    if (!fs.existsSync(this.file)) { this.save(); return; }
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (Array.isArray(raw) && raw.length > 0) this.chain = raw;
    } catch (err) {
      console.error(`[${this.nodeId}] 账本读取失败，使用创世块重建:`, err.message);
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.chain, null, 2), 'utf8');
  }

  /** 校验单块：结构 → 头哈希 → 父链 → Merkle → 交易 → 背书法定人数 */
  inspectBlock(block, previous) {
    const h = block && block.header;
    if (!h || !Array.isArray(block.txs) || !Array.isArray(block.endorsements)) return '区块结构不完整';
    if (h.chainId !== cfg.chainId) return '区块头链标识不匹配';
    if (headerDigest(h) !== block.hash) return `#${h.height} 区块头哈希与内容不符（疑似篡改）`;
    if (h.height !== previous.header.height + 1) return `#${h.height} 区块高度不连续`;
    if (h.prevHash !== previous.hash) return `#${h.height} 父哈希断链`;
    if (h.merkleRoot !== merkleRoot(block.txs.map(txDigest))) return `#${h.height} Merkle 根与交易列表不符`;
    if (h.txCount !== block.txs.length) return `#${h.height} 交易计数不符`;
    if (!this.registry[h.proposer]) return `#${h.height} 提议方不是联盟成员`;

    for (const tx of block.txs) {
      const reason = checkTransaction(tx, this.registry);
      if (reason) return `#${h.height} 交易非法: ${reason}`;
    }

    const seen = new Set();
    let valid = 0;
    for (const endorsement of block.endorsements) {
      if (!endorsement || seen.has(endorsement.signer)) continue;
      if (!verifyEndorsement(this.registry, endorsement, block)) return `#${h.height} 存在无效背书签名`;
      seen.add(endorsement.signer);
      valid += 1;
    }
    if (valid < cfg.consensus.quorum) {
      return `#${h.height} 背书不足 ${valid}/${cfg.consensus.quorum}（未达法定人数）`;
    }
    return null;
  }

  /** 整链校验，返回首个异常块定位 */
  validateChain(chain = this.chain) {
    if (!Array.isArray(chain) || chain.length === 0) return { valid: false, index: 0, reason: '账本为空' };
    if (chain[0].hash !== createGenesis().hash) return { valid: false, index: 0, reason: '创世区块不一致' };
    for (let i = 1; i < chain.length; i += 1) {
      const reason = this.inspectBlock(chain[i], chain[i - 1]);
      if (reason) return { valid: false, index: i, reason };
    }
    return { valid: true, index: -1, reason: '整链校验通过：哈希链、Merkle 根、交易签名与背书均有效' };
  }

  /** 校验通过才允许追加，并立即落盘 */
  append(block) {
    const reason = this.inspectBlock(block, this.head);
    if (reason) throw new Error(reason);
    this.chain.push(block);
    this.save();
    return block;
  }

  /** 最长有效链优先；本地链失效时同高度合法链也可纠偏 */
  adopt(chain) {
    if (!Array.isArray(chain) || chain.length <= this.chain.length) return false;
    if (!this.validateChain(chain).valid) return false;
    this.chain = JSON.parse(JSON.stringify(chain));
    this.save();
    return true;
  }

  txsByBatch(batchId) {
    const result = [];
    for (const block of this.chain) {
      for (const tx of block.txs) {
        if (tx.batchId === batchId) result.push({ block, tx });
      }
    }
    return result;
  }

  allDocAnchors() {
    const result = [];
    for (const block of this.chain) {
      for (const tx of block.txs) {
        if (tx.docHash) result.push({ height: block.header.height, blockHash: block.hash, tx });
      }
    }
    return result;
  }
}

module.exports = Ledger;
