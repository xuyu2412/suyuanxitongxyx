'use strict';
const cfg = require('../consortium.json');
const { sha256, stableStringify, signText, verifyText } = require('./crypto');

// 交易签名原文的字段顺序，链端与业务后端必须完全一致
const TX_FIELDS = [
  'txId', 'chainId', 'type', 'batchId', 'productCode', 'productName',
  'stage', 'stageLabel', 'actor', 'org', 'location', 'docName', 'docHash',
  'remark', 'timestamp'
];

function canonicalTx(tx) {
  const obj = {};
  for (const field of TX_FIELDS) obj[field] = tx && tx[field] !== undefined ? tx[field] : '';
  return stableStringify(obj);
}

function txDigest(tx) {
  return sha256(canonicalTx(tx));
}

/** 业务后端调用：用成员私钥签发一条业务交易 */
function issueTransaction(identities, payload) {
  const actor = payload.actor;
  const record = identities[actor];
  if (!record) throw new Error(`联盟中不存在业务方 ${actor}`);
  const tx = {
    txId: payload.txId,
    chainId: cfg.chainId,
    type: payload.type || 'CUSTODY_EVENT',
    batchId: payload.batchId,
    productCode: payload.productCode || '',
    productName: payload.productName || '',
    stage: payload.stage,
    stageLabel: cfg.stages[payload.stage] || payload.stage,
    actor,
    org: payload.org || '',
    location: payload.location,
    docName: payload.docName || '',
    docHash: payload.docHash || '',
    remark: payload.remark || '',
    timestamp: payload.timestamp
  };
  return {
    ...tx,
    publicKey: record.publicKey,
    signature: signText(record.privateKey, canonicalTx(tx))
  };
}

/** 背书签名原文：绑定链标识、高度、区块哈希、父哈希、Merkle 根与提议方 */
function endorsementText(block) {
  const h = block.header;
  return [h.chainId, h.height, block.hash, h.prevHash, h.merkleRoot, h.proposer].join('|');
}

function makeEndorsement(identities, signerId, block) {
  return {
    signer: signerId,
    publicKey: identities[signerId].publicKey,
    signature: signText(identities[signerId].privateKey, endorsementText(block))
  };
}

function verifyEndorsement(registry, endorsement, block) {
  const member = registry[endorsement && endorsement.signer];
  if (!member) return false;
  if (endorsement.publicKey !== member.publicKey) return false;
  return verifyText(member.publicKey, endorsementText(block), endorsement.signature);
}

/** 链端独立校验交易：成员身份 + 环节权限 + Ed25519 签名 */
function checkTransaction(tx, registry) {
  if (!tx || typeof tx !== 'object') return '交易载荷不是对象';
  if (tx.chainId !== cfg.chainId) return `链标识不匹配（期望 ${cfg.chainId}）`;
  const member = registry[tx.actor];
  if (!member) return `未知联盟业务方: ${tx.actor}`;
  if (!member.stages.includes(tx.stage)) return `权限拦截：${member.name} 无权签发 ${cfg.stages[tx.stage] || tx.stage}`;
  if (tx.publicKey !== member.publicKey) return '交易公钥与联盟公钥注册表不一致（疑似伪造身份）';
  if (!tx.signature) return '业务交易缺少角色数字签名';
  if (!verifyText(member.publicKey, canonicalTx(tx), tx.signature)) return 'Ed25519 交易签名验签失败（内容被篡改）';
  return null;
}

module.exports = { TX_FIELDS, canonicalTx, txDigest, issueTransaction, endorsementText, makeEndorsement, verifyEndorsement, checkTransaction };
