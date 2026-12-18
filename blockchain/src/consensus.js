'use strict';
const cfg = require('../consortium.json');
const { createBlock } = require('./block');
const { checkTransaction, makeEndorsement } = require('./txRules');
const { peersOf, request, broadcast } = require('./network');

/**
 * EPoA 共识一轮：
 * 1. 提议节点（事件签发方）校验交易并组装候选区块
 * 2. 向其余联盟成员广播 /consensus/prepare，收集对区块头的 Ed25519 背书
 * 3. 达到 quorum 后本地提交，并 Gossip /consensus/commit 给全网
 */
async function proposeAndCommit(ctx, tx) {
  const reason = checkTransaction(tx, ctx.registry);
  if (reason) { const e = new Error(reason); e.code = 403; throw e; }

  const candidate = createBlock({ prevBlock: ctx.ledger.head, txs: [tx], proposer: ctx.node.id });
  const peers = peersOf(ctx.node.id);

  const results = await Promise.allSettled(
    peers.map((m) => request(m, '/consensus/prepare', { method: 'POST', body: { block: candidate } }))
  );

  const endorsements = [makeEndorsement(ctx.identities, ctx.node.id, candidate)];
  const failures = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled' && result.value && result.value.endorsement) {
      endorsements.push(result.value.endorsement);
    } else {
      failures.push(`${peers[index].name}: ${result.reason ? result.reason.message : '未返回背书'}`);
    }
  });

  if (endorsements.length < cfg.consensus.quorum) {
    const e = new Error(`背书未达法定人数 ${endorsements.length}/${cfg.consensus.quorum}；${failures.join('；')}`);
    e.code = 503;
    throw e;
  }

  candidate.endorsements = endorsements;
  ctx.ledger.append(candidate);
  await broadcast(peers, '/consensus/commit', { block: candidate });
  console.log(`[${ctx.node.id}] 区块 #${candidate.header.height} 已提交，背书 ${endorsements.length}/${cfg.consensus.total}`);
  return { block: candidate, endorsementCount: endorsements.length, failures };
}

/** 从邻居拉取账本，采用最长有效链纠偏 */
async function syncFromPeers(ctx) {
  const peers = peersOf(ctx.node.id);
  const results = await Promise.allSettled(peers.map((m) => request(m, '/chain/blocks')));
  let adopted = false;
  let best = ctx.ledger.height;
  for (const result of results) {
    if (result.status !== 'fulfilled' || !Array.isArray(result.value)) continue;
    const candidate = result.value;
    if (candidate.length > best && ctx.ledger.adopt(candidate)) {
      best = candidate.length;
      adopted = true;
    }
  }
  return { adopted, height: ctx.ledger.height };
}

module.exports = { proposeAndCommit, syncFromPeers };
