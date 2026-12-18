<template>
  <div>
    <PageHead eyebrow="TRACE & VERIFY / 溯源验真" title="商品全链路溯源时间轴"
      desc="按溯源码从联盟链账本聚合全部业务交易，逐条校验 Ed25519 角色签名、环节权限与背书记录。">
      <template #actions><button class="btn ghost" @click="loadBatches">↻ 刷新批次</button></template>
    </PageHead>

    <div class="card" style="margin-bottom:16px">
      <div style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
        <div class="field" style="flex:1;min-width:260px;margin:0">
          <label>溯源码 batchId</label>
          <input v-model="batchId" placeholder="QG-2026-0001" @keyup.enter="query" />
        </div>
        <button class="btn primary" :disabled="loading" @click="query">{{ loading ? '查询中…' : '查询链上溯源' }}</button>
        <select v-model="batchId" class="btn ghost" style="max-width:280px" @change="query">
          <option value="">从已建档批次选择</option>
          <option v-for="b in batches" :key="b.batchId" :value="b.batchId">{{ b.batchId }} · {{ b.productName }}</option>
        </select>
      </div>
    </div>

    <div v-if="error" class="notice bad">{{ error }}</div>

    <template v-if="trace">
      <div class="grid g4" style="margin-bottom:16px">
        <div class="card stat"><span class="stat-label">BATCH ID</span><span class="stat-value teal" style="font-size:19px">{{ trace.batchId }}</span><span class="stat-foot">{{ trace.product?.productName || '—' }}</span></div>
        <div class="card stat"><span class="stat-label">EVENTS</span><span class="stat-value blue">{{ trace.stats.events }}</span><span class="stat-foot">链上流转事件</span></div>
        <div class="card stat"><span class="stat-label">VERIFIED SIG</span><span class="stat-value violet">{{ trace.stats.verified }}</span><span class="stat-foot">签名验真通过</span></div>
        <div class="card stat"><span class="stat-label">DOC ANCHORS</span><span class="stat-value amber">{{ trace.stats.docAnchors }}</span><span class="stat-foot">链上单证指纹</span></div>
      </div>

      <div class="grid left-wide">
        <div class="card">
          <h3 class="card-title"><span class="bar"></span>跨境流转时间轴</h3>
          <p class="card-sub">数据源 {{ trace.chain.sourceName }} · 区块高度 {{ trace.chain.height }} · 整链校验 {{ trace.chain.chainValid ? '通过' : '异常' }}</p>
          <div class="timeline">
            <div v-for="(item, i) in trace.timeline" :key="i" class="tl-item">
              <div class="tl-head">
                <span class="tl-stage">{{ item.stageLabel }}</span>
                <span class="badge blue">#{{ item.height }}</span>
                <span :class="['badge', item.signatureValid ? 'green' : 'red']">{{ item.signatureValid ? '签名有效' : '签名异常' }}</span>
                <span class="badge">{{ item.endorsementCount }}/4 背书</span>
              </div>
              <div class="tl-body">
                <b>{{ item.actorName }}</b> · {{ item.org }} · {{ item.location }}<br />
                <span class="mono">区块 {{ shortHash(item.blockHash, 16, 8) }} · {{ formatTime(item.timestamp) }}</span><br />
                <span v-if="item.remark">备注：{{ item.remark }}</span>
                <span v-if="item.docHash" class="chip violet" style="margin-top:6px">单证 {{ item.docName }} · {{ shortHash(item.docHash, 14, 6) }}</span>
              </div>
            </div>
          </div>
          <div v-if="!trace.timeline.length" class="empty">该批次尚未产生链上流转事件</div>
        </div>

        <div class="card">
          <h3 class="card-title"><span class="bar"></span>批次档案与参与方</h3>
          <div class="kv">
            <span class="k">溯源码</span><span class="v">{{ trace.batchId }}</span>
            <span class="k">商品名称</span><span class="v">{{ trace.product?.productName || '—' }}</span>
            <span class="k">商品编码</span><span class="v">{{ trace.product?.productCode || '—' }}</span>
            <span class="k">原产地</span><span class="v">{{ trace.product?.origin || '—' }}</span>
            <span class="k">规格</span><span class="v">{{ trace.product?.spec || '—' }}</span>
            <span class="k">参与业务方</span><span class="v">{{ trace.stats.participants.join(' / ') || '—' }}</span>
          </div>
          <h3 class="card-title" style="margin-top:16px"><span class="bar"></span>验真说明</h3>
          <p class="card-sub" style="margin-bottom:0">每条交易均携带签发方 Ed25519 公钥与签名；链端在共识出块时校验成员身份与环节权限，区块由不少于 3 名联盟成员背书，任何篡改都会导致 Merkle 根、区块头哈希或背书签名失配。</p>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import PageHead from '../components/PageHead.vue';
import { api, shortHash, formatTime } from '../api';

const route = useRoute();
const batches = ref([]);
const batchId = ref('');
const trace = ref(null);
const error = ref('');
const loading = ref(false);

async function loadBatches() {
  try { batches.value = (await api.batches()).shuju || []; } catch {}
}
async function query() {
  if (!batchId.value.trim()) { error.value = '请输入或选择溯源码'; return; }
  loading.value = true; error.value = '';
  try { trace.value = await api.trace(batchId.value.trim()); }
  catch (e) { trace.value = null; error.value = e.message; }
  finally { loading.value = false; }
}
onMounted(async () => {
  await loadBatches();
  if (route.query.batchId) { batchId.value = route.query.batchId; query(); }
  else if (batches.value.length) { batchId.value = batches.value[0].batchId; query(); }
});
</script>
