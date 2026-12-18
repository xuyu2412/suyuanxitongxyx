'use strict';
const cfg = require('./consortium.json');
const { ensureIdentities, syncRegistry } = require('./src/identity');
const Ledger = require('./src/ledger');
const { startNodeApi } = require('./src/httpApi');
const { syncFromPeers } = require('./src/consensus');

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const nodeId = argValue('--node', 'supplier');
const node = cfg.members.find((m) => m.id === nodeId);
if (!node) {
  console.error(`未知联盟节点 ${nodeId}，可选: ${cfg.members.map((m) => m.id).join(', ')}`);
  process.exit(1);
}

const identities = ensureIdentities();
const registry = syncRegistry(identities);
const ledger = new Ledger(node.id, registry);
const check = ledger.validateChain();
console.log(`[${node.id}] 账本加载完成：高度 ${ledger.height}，校验 ${check.valid ? '通过' : '异常 -> ' + check.reason}`);

const ctx = { node, identities, registry, ledger };
startNodeApi(ctx);

// 启动后稍作延迟，从邻居拉取最长有效链，保证新加入节点与全网账本一致
setTimeout(() => {
  syncFromPeers(ctx).then((r) => {
    if (r.adopted) console.log(`[${node.id}] 已从邻居同步账本至高度 ${r.height}`);
  }).catch(() => {});
}, 900);
