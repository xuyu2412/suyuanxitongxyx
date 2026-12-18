'use strict';
const { consortium, members, apiBase } = require('./config');

async function callNode(member, route, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${apiBase(member)}${route}`, {
      method: options.method || 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal
    });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
    if (!response.ok) throw new Error((data && data.error) || `节点 HTTP ${response.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/** 多节点健康探测，返回每个节点的在线状态、高度、整链校验结果 */
async function inspectNetwork() {
  const list = await Promise.all(consortium.members.map(async (member) => {
    try {
      const [info, check] = await Promise.all([
        callNode(member, '/chain/info'),
        callNode(member, '/chain/validate')
      ]);
      return { ...info, online: true, valid: check.valid, invalidIndex: check.index, reason: check.reason };
    } catch (err) {
      return {
        nodeId: member.id, nodeName: member.name, org: member.org, duty: member.duty,
        accent: member.accent, port: member.port, chainId: consortium.chainId,
        consensus: consortium.consensus.algorithm, quorum: consortium.consensus.quorum,
        totalMembers: consortium.consensus.total, online: false, valid: false,
        height: 0, headHash: '', reason: err.message, peers: []
      };
    }
  }));
  const online = list.filter((n) => n.online);
  const sameHead = online.length > 0 && new Set(online.map((n) => `${n.height}|${n.headHash}`)).size === 1;
  return {
    consensusOk: online.length >= consortium.consensus.quorum && sameHead && online.every((n) => n.valid),
    onlineCount: online.length,
    quorum: consortium.consensus.quorum,
    nodes: list
  };
}

/** 选取高度最高且整链校验通过的账本作为可信数据源 */
async function trustedLedger() {
  const candidates = await Promise.allSettled(
    consortium.members.map(async (member) => {
      const [blocks, check] = await Promise.all([
        callNode(member, '/chain/blocks'),
        callNode(member, '/chain/validate')
      ]);
      return { member, blocks, valid: check.valid };
    })
  );
  const usable = candidates
    .filter((r) => r.status === 'fulfilled' && Array.isArray(r.value.blocks) && r.value.valid)
    .map((r) => r.value)
    .sort((a, b) => b.blocks.length - a.blocks.length);
  if (usable.length === 0) throw new Error('没有可用的健康联盟节点，请先运行 npm start 启动链端');
  const best = usable[0];
  return { sourceNode: best.member.id, sourceName: best.member.name, chainValid: true, blocks: best.blocks };
}

/** 把业务交易交给签发方节点发起一轮 EPoA 共识；节点离线时降级到其他在线节点 */
async function submitTransaction(actor, tx) {
  const errors = [];
  const order = [members[actor], ...consortium.members.filter((m) => m.id !== actor)].filter(Boolean);
  for (const member of order) {
    try {
      return await callNode(member, '/chain/tx', { method: 'POST', body: { tx } });
    } catch (err) {
      errors.push(`${member.name}: ${err.message}`);
      if (err.message.includes('背书未达法定人数') || err.message.includes('交易非法') || err.message.includes('权限拦截')) throw err;
    }
  }
  throw new Error(`所有联盟节点均无法提交交易：${errors.join('；')}`);
}

module.exports = { callNode, inspectNetwork, trustedLedger, submitTransaction };
