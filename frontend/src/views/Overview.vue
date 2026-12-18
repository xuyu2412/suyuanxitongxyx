<template>
  <div>
    <PageHead eyebrow="CONSORTIUM NETWORK / 链网总览" title="自贸港跨境溯源联盟链驾驶舱"
      desc="4 个业务方记账节点 · EPoA 背书权威证明 · 区块头 Merkle 根校验 · 全网账本一致性巡检">
      <template #actions>
        <button class="btn ghost" :disabled="loading" @click="load">↻ 刷新全网状态</button>
      </template>
    </PageHead>

    <div v-if="error" class="notice bad">{{ error }}</div>
    <div v-else :class="['notice', network.consensusOk ? '' : 'warn']">
      <b>{{ network.consensusOk ? '全网共识正常' : '节点未全部就绪或账本存在分歧' }}</b>
      · 在线 {{ network.onlineCount }}/4 节点 · 法定背书人数 {{ network.quorum || 3 }} ·
      {{ network.consensusOk ? '各节点区块高度与头部哈希一致，整链校验通过' : '可点击节点卡片下方同步按钮触发 Gossip 账本同步' }}
    </div>

    <div class="grid g4" style="margin-bottom:16px">
      <div class="card stat"><span class="stat-label">BLOCK HEIGHT</span><span class="stat-value teal">{{ stats.height ?? '—' }}</span><span class="stat-foot">当前链上区块高度</span></div>
      <div class="card stat"><span class="stat-label">ON-CHAIN TX</span><span class="stat-value blue">{{ stats.txCount ?? '—' }}</span><span class="stat-foot">已背书业务交易数</span></div>
      <div class="card stat"><span class="stat-label">ONLINE NODES</span><span class="stat-value violet">{{ network.onlineCount ?? '—' }}<small style="font-size:13px;color:var(--muted)"> / 4</small></span><span class="stat-foot">联盟记账节点在线数</span></div>
      <div class="card stat"><span class="stat-label">BATCHES / DOCS</span><span class="stat-value amber">{{ stats.batchCount ?? '—' }}<small style="font-size:13px;color:var(--muted)"> / {{ stats.docAnchorCount ?? '—' }}</small></span><span class="stat-foot">建档批次 / 链上单证锚点</span></div>
    </div>

    <div class="grid left-wide" style="margin-bottom:16px">
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>联盟链网络拓扑</h3>
        <p class="card-sub">提议节点由业务事件签发方担任，候选区块须获得不少于 3/4 成员对区块头的 Ed25519 背书方可提交。</p>
        <NodeTopology :nodes="network.nodes || []" />
        <div class="grid g4" style="gap:10px; margin-top:6px">
          <div v-for="node in (network.nodes || [])" :key="node.nodeId" class="node-card">
            <div class="node-top">
              <span class="node-orb" :style="{ background: node.online ? node.accent : '#b2605c', color: node.accent }"></span>
              <div><div class="node-name">{{ node.nodeName }}</div><div class="node-org">{{ node.org }}</div></div>
            </div>
            <div class="node-metrics"><span>H <b>{{ node.height ?? 0 }}</b></span><span>{{ node.online ? (node.valid ? '校验通过' : '账本异常') : '离线' }}</span></div>
            <button class="btn small ghost" :disabled="syncing === node.nodeId" @click="sync(node.nodeId)">
              {{ syncing === node.nodeId ? '同步中…' : '触发账本同步' }}
            </button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title"><span class="bar"></span>链架构与共识参数</h3>
        <p class="card-sub">基于自研联盟链模型，不使用 PoW 工作量证明，改用许可成员背书共识。</p>
        <div class="kv">
          <span class="k">CHAIN ID</span><span class="v">{{ arch.chainId || 'QG-FTP-2026' }}</span>
          <span class="k">CONSENSUS</span><span class="v">{{ arch.consensus?.algorithm || 'EPoA 背书权威证明' }}</span>
          <span class="k">QUORUM</span><span class="v">{{ arch.consensus?.quorum || 3 }} / {{ arch.consensus?.total || 4 }}</span>
          <span class="k">PROPOSER</span><span class="v">{{ arch.consensus?.proposerRule || '事件签发方' }}</span>
          <span class="k">BLOCK HEADER</span><span class="v">height / prevHash / merkleRoot / proposer / timestamp</span>
          <span class="k">TX SIGNATURE</span><span class="v">Ed25519 成员私钥 + 环节权限校验</span>
          <span class="k">GOSSIP</span><span class="v">{{ arch.consensus?.gossip || 'HTTP Gossip + 最长有效链同步' }}</span>
        </div>
        <div style="margin-top:8px">
          <span v-for="m in (arch.members || [])" :key="m.id" class="chip" :style="{ color: m.accent, borderColor: m.accent + '55' }">{{ m.name }} · {{ m.stages.length }} 环节</span>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title"><span class="bar"></span>最新区块</h3>
      <p class="card-sub">数据来源：{{ ledger.sourceName || '健康节点' }} · 整链校验 {{ ledger.chainValid ? '通过' : '异常' }}</p>
      <table class="table">
        <thead><tr><th>高度</th><th>区块哈希</th><th>Merkle 根</th><th>提议节点</th><th>交易 / 背书</th><th>出块时间</th></tr></thead>
        <tbody>
          <tr v-for="b in recent" :key="b.hash">
            <td class="mono hl">#{{ b.header.height }}</td>
            <td class="mono dim">{{ shortHash(b.hash, 14, 8) }}</td>
            <td class="mono dim">{{ shortHash(b.header.merkleRoot, 12, 6) }}</td>
            <td>{{ memberName(b.header.proposer) }}</td>
            <td class="mono">{{ b.txs.length }} / {{ b.endorsements.length }}</td>
            <td class="mono dim">{{ formatTime(b.header.timestamp) }}</td>
          </tr>
          <tr v-if="!recent.length"><td colspan="6" class="empty">暂无区块数据，请确认联盟链节点已启动</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import PageHead from '../components/PageHead.vue';
import NodeTopology from '../components/NodeTopology.vue';
import { api, shortHash, formatTime } from '../api';

const network = ref({ nodes: [], onlineCount: 0, quorum: 3, consensusOk: false });
const stats = ref({});
const arch = ref({});
const ledger = ref({ blocks: [] });
const error = ref('');
const loading = ref(false);
const syncing = ref('');
let timer = null;

const recent = computed(() => (ledger.value.blocks || []).slice(-6).reverse());
const memberName = (id) => (arch.value.members || []).find((m) => m.id === id)?.name || id;

async function load() {
  loading.value = true;
  const results = await Promise.allSettled([api.network(), api.stats(), api.architecture(), api.ledger()]);
  if (results[0].status === 'fulfilled') network.value = results[0].value;
  if (results[1].status === 'fulfilled') stats.value = results[1].value;
  if (results[2].status === 'fulfilled') arch.value = results[2].value;
  if (results[3].status === 'fulfilled') ledger.value = results[3].value;
  error.value = results.every((r) => r.status === 'rejected')
    ? '业务后端未连通，请先运行 npm start（后端地址 http://127.0.0.1:4000/api）' : '';
  loading.value = false;
}
async function sync(id) {
  syncing.value = id;
  try { await api.syncNode(id); setTimeout(load, 700); } catch (e) { error.value = e.message; }
  finally { syncing.value = ''; }
}
onMounted(() => { load(); timer = setInterval(load, 10000); });
onUnmounted(() => clearInterval(timer));
</script>
