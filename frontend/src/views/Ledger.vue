<template>
  <div>
    <PageHead eyebrow="LEDGER EXPLORER / 账本浏览器" title="联盟链账本与区块结构"
      desc="查看每个区块的区块头、Merkle 根、父哈希、业务交易与联盟成员背书签名，可展开完整 JSON。">
      <template #actions><button class="btn ghost" @click="load">↻ 刷新账本</button></template>
    </PageHead>

    <div v-if="error" class="notice bad">{{ error }}</div>
    <div v-else class="notice">
      数据来源 <b>{{ ledger.sourceName || '—' }}</b> · 链高度 <b>{{ ledger.height ?? 0 }}</b> ·
      共 {{ (ledger.blocks || []).length }} 个区块 · 整链校验 <b>{{ ledger.chainValid ? '通过' : '异常' }}</b>
    </div>

    <div class="card">
      <h3 class="card-title"><span class="bar"></span>区块列表（点击展开）</h3>
      <p class="card-sub">区块哈希 = sha256(区块头确定性序列化)；Merkle 根由区块内全部交易哈希两两归并得到。</p>

      <div v-for="block in ordered" :key="block.hash" class="block-row">
        <div class="block-head" @click="toggle(block.hash)">
          <span class="block-index">#{{ block.header.height }}</span>
          <span class="badge" :class="block.header.height === 0 ? 'blue' : 'green'">{{ block.header.height === 0 ? 'GENESIS' : 'EPoA 已背书' }}</span>
          <span class="mono dim" style="flex:1;min-width:220px">{{ shortHash(block.hash, 20, 12) }}</span>
          <span class="badge blue">{{ block.txs.length }} TX</span>
          <span class="badge">{{ block.endorsements.length }} / 4 背书</span>
          <span class="mono dim">{{ formatTime(block.header.timestamp) }}</span>
          <span class="hl">{{ open === block.hash ? '−' : '+' }}</span>
        </div>
        <div v-if="open === block.hash" class="block-detail">
          <div class="kv">
            <span class="k">BLOCK HASH</span><span class="v">{{ block.hash }}</span>
            <span class="k">PREV HASH</span><span class="v">{{ block.header.prevHash }}</span>
            <span class="k">MERKLE ROOT</span><span class="v">{{ block.header.merkleRoot }}</span>
            <span class="k">PROPOSER</span><span class="v">{{ memberName(block.header.proposer) }} ({{ block.header.proposer }})</span>
            <span class="k">CHAIN / VERSION</span><span class="v">{{ block.header.chainId }} / v{{ block.header.version }}</span>
            <span class="k">TIMESTAMP</span><span class="v">{{ block.header.timestamp }} · {{ formatTime(block.header.timestamp) }}</span>
            <span class="k">ENDORSERS</span><span class="v">{{ block.endorsements.map(e => e.signer).join(', ') || '创世区块（免背书）' }}</span>
          </div>
          <div style="margin:6px 0 10px">
            <span v-for="tx in block.txs" :key="tx.txId" class="chip teal">{{ stageName(tx.stage) }} · {{ tx.batchId }}</span>
            <span v-if="!block.txs.length" class="dim" style="font-size:11px">无业务交易</span>
          </div>
          <div class="json-box">{{ JSON.stringify(block, null, 2) }}</div>
        </div>
      </div>
      <div v-if="!ordered.length" class="empty">账本为空或服务未启动</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import PageHead from '../components/PageHead.vue';
import { api, shortHash, formatTime } from '../api';

const ledger = ref({ blocks: [] });
const arch = ref({ members: [], stages: {} });
const open = ref('');
const error = ref('');
const ordered = computed(() => (ledger.value.blocks || []).slice().reverse());
const memberName = (id) => (arch.value.members || []).find((m) => m.id === id)?.name || id;
const stageName = (s) => (arch.value.stages || {})[s] || s;
function toggle(hash) { open.value = open.value === hash ? '' : hash; }
async function load() {
  const r = await Promise.allSettled([api.ledger(), api.architecture()]);
  if (r[0].status === 'fulfilled') { ledger.value = r[0].value; error.value = ''; }
  else error.value = r[0].reason?.message || '账本读取失败';
  if (r[1].status === 'fulfilled') arch.value = r[1].value;
}
onMounted(load);
</script>
