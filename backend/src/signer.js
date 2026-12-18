'use strict';
const { loadIdentities, ensureIdentities, syncRegistry, loadRegistry } = require('../../blockchain/src/identity');
const { issueTransaction, checkTransaction } = require('../../blockchain/src/txRules');

/** 业务后端持有联盟成员私钥，为每条流转事件生成 Ed25519 角色签名 */
function signBusinessEvent(payload) {
  const identities = loadIdentities() || ensureIdentities();
  syncRegistry(identities);
  return issueTransaction(identities, payload);
}

function verifyBusinessEvent(tx) {
  const registry = loadRegistry();
  if (!registry) return { verified: null, note: '公钥注册表尚未初始化' };
  const problem = checkTransaction(tx, registry);
  return { verified: !problem, note: problem || 'Ed25519 角色签名与环节权限均有效' };
}

module.exports = { signBusinessEvent, verifyBusinessEvent };
