'use strict';
const crypto = require('crypto');

/** 统一 SHA-256 摘要（十六进制） */
function sha256(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

/** 确定性序列化：对象字段按写入顺序固定，保证多节点哈希一致 */
function stableStringify(value) {
  return JSON.stringify(value);
}

function digestObject(value) {
  return sha256(stableStringify(value));
}

/** 生成 Ed25519 联盟成员密钥对（PEM） */
function makeKeyPair() {
  return crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });
}

function signText(privateKeyPem, text) {
  return crypto.sign(null, Buffer.from(text, 'utf8'), privateKeyPem).toString('base64');
}

function verifyText(publicKeyPem, text, signatureBase64) {
  try {
    return crypto.verify(
      null,
      Buffer.from(text, 'utf8'),
      publicKeyPem,
      Buffer.from(signatureBase64, 'base64')
    );
  } catch {
    return false;
  }
}

function hashBuffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** 二叉 Merkle 树根：奇数叶子复制末位，空树返回空串哈希 */
function merkleRoot(leaves) {
  if (!Array.isArray(leaves) || leaves.length === 0) return sha256('');
  let level = leaves.map((x) => String(x));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      next.push(sha256(left + right));
    }
    level = next;
  }
  return level[0];
}

module.exports = { sha256, stableStringify, digestObject, makeKeyPair, signText, verifyText, hashBuffer, merkleRoot };
