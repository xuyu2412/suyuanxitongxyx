<template>
  <div>
    <PageHead eyebrow="ON-CHAIN EVENT / 流转上链" title="跨境流转事件签发与上链"
      desc="选择业务方与环节后由后端使用成员私钥签名，提交至联盟链发起一轮 EPoA 背书共识并广播出块。">
      <template #actions><button class="btn ghost" @click="load">↻ 刷新数据</button></template>
    </PageHead>

    <div class="grid left-wide">
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>签发流转事件</h3>
        <p class="card-sub">角色与环节权限在业务后端和链端双重校验，越权提交会被 403 拦截。</p>
        <div v-if="message" :class="['notice', ok ? '' : 'bad']">{{ message }}</div>

        <div class="field"><label>业务方 actor *</label>
          <select v-model="form.actor" @change="onActorChange">
            <option v-for="m in roles.members || []" :key="m.id" :value="m.id">{{ m.name }} · {{ m.org }}</option>
          </select>
        </div>
        <div class="field"><label>流转环节 stage *</label>
          <select v-model="form.stage">
            <option v-for="s in allowedStages" :key="s" :value="s">{{ (roles.stages || {})[s] || s }}</option>
          </select>
          <span class="hint">当前业务方职责：{{ currentMember?.duty || '—' }}</span>
        </div>
        <div class="field"><label>溯源码 batchId *</label>
          <select v-model="form.batchId">
            <option value="">请选择已建档批次</option>
            <option v-for="b in batches" :key="b.batchId" :value="b.batchId">{{ b.batchId }} · {{ b.productName }}</option>
          </select>
        </div>
        <div class="field"><label>操作地点 location *</label><input v-model="form.location" :placeholder="defaultLocation" /></div>
        <div class="field"><label>备注 remark</label><textarea v-model="form.remark" placeholder="例如：集装箱号、仓单号、温控记录"></textarea></div>
        <div class="grid g2" style="gap:0 12px">
          <div class="field"><label>附带单证名</label><input v-model="form.docName" placeholder="选填" /></div>
          <div class="field"><label>单证 SHA-256 指纹</label><input v-model="form.docHash" placeholder="选填，可在单证存证页获取" /></div>
        </div>
        <button class="btn primary" style="width:100%" :disabled="saving" @click="submit">
          {{ saving ? '共识出块中…' : '签名并广播上链' }}
        </button>

        <div v-if="result" class="card" style="margin-top:18px; background:#f1f5fa">
          <h3 class="card-title"><span class="bar"></span>上链回执</h3>
          <div class="kv">
            <span class="k">BLOCK</span><span class="v">#{{ result.block.header.height }}</span>
            <span class="k">BLOCK HASH</span><span class="v">{{ result.block.hash }}</span>
            <span class="k">MERKLE ROOT</span><span class="v">{{ result.block.header.merkleRoot }}</span>
            <span class="k">PROPOSER</span><span class="v">{{ result.proposerNode }}</span>
            <span class="k">ENDORSEMENTS</span><span class="v">{{ result.endorsementCount }} / 4 联盟成员背书</span>
            <span class="k">TX ID</span><span class="v">{{ result.tx.txId }}</span>
          </div>
        </div>
      </div>

      <div>
        <div class="card" style="margin-bottom:16px">
          <h3 class="card-title"><span class="bar"></span>业务方与环节权限</h3>
          <p class="card-sub">联盟成员共 4 个，每个成员仅可签发自身职责范围内的环节。</p>
          <div v-for="m in roles.members || []" :key="m.id" style="margin-bottom:14px">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
              <span class="node-orb" :style="{ background: m.accent, color: m.accent }"></span>
              <b style="font-size:13px">{{ m.name }}</b>
              <span class="dim" style="font-size:11px">{{ m.org }}</span>
            </div>
            <span v-for="s in m.stages" :key="s" class="chip teal">{{ (roles.stages || {})[s] || s }}</span>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title"><span class="bar"></span>最近上链交易</h3>
          <p class="card-sub">来自健康节点的最新账本，展示区块高度、哈希与业务数据。</p>
          <div v-for="item in recent" :key="item.tx.txId" style="padding:10px 0;border-bottom:1px solid #eef1f6">
            <div style="display:flex;justify-content:space-between;gap:8px">
              <span class="mono hl">#{{ item.block.header.height }}</span>
              <span class="mono dim">{{ item.block.hash.slice(0, 14) }}…</span>
            </div>
            <div style="font-size:12px;margin-top:5px">{{ (roles.stages || {})[item.tx.stage] || item.tx.stageLabel }} · {{ item.tx.location }}</div>
            <div class="mono dim" style="font-size:10.5px;margin-top:3px">{{ item.tx.batchId }} · {{ item.tx.actor }} · 背书 {{ item.block.endorsements.length }}</div>
          </div>
          <div v-if="!recent.length" class="empty">暂无交易记录</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import PageHead from '../components/PageHead.vue';
import { api } from '../api';

const roles = ref({ members: [], stages: {} });
const batches = ref([]);
const ledger = ref({ blocks: [] });
const form = ref({ actor: 'supplier', stage: 'origin_filing', batchId: '', location: '', remark: '', docName: '', docHash: '' });
const message = ref(''); const ok = ref(false); const saving = ref(false); const result = ref(null);

const currentMember = computed(() => (roles.value.members || []).find((m) => m.id === form.value.actor));
const allowedStages = computed(() => currentMember.value?.stages || []);
const defaultLocation = computed(() => ({
  supplier: '新加坡裕廊加工厂', carrier: '新加坡港 → 海口秀英港',
  bonded: '海口综合保税区 3 号仓', customs: '海口海关查验场'
})[form.value.actor] || '请填写操作地点');
const recent = computed(() => {
  const items = [];
  for (const block of (ledger.value.blocks || []).slice().reverse()) {
    for (const tx of block.txs || []) items.push({ block, tx });
    if (items.length >= 6) break;
  }
  return items;
});

async function load() {
  const r = await Promise.allSettled([api.roles(), api.batches(), api.ledger()]);
  if (r[0].status === 'fulfilled') roles.value = r[0].value;
  if (r[1].status === 'fulfilled') batches.value = r[1].value.shuju || [];
  if (r[2].status === 'fulfilled') ledger.value = r[2].value;
  if (!form.value.batchId && batches.value.length) form.value.batchId = batches.value[0].batchId;
}
function onActorChange() { form.value.stage = allowedStages.value[0] || ''; }
async function submit() {
  saving.value = true; message.value = ''; result.value = null;
  try {
    const payload = { ...form.value, location: form.value.location || defaultLocation.value };
    const res = await api.submitEvent(payload);
    result.value = res; ok.value = true;
    message.value = `上链成功：区块 #${res.block.header.height}，获得 ${res.endorsementCount}/4 成员背书`;
    form.value.remark = '';
    await load();
  } catch (e) { ok.value = false; message.value = e.message; }
  finally { saving.value = false; }
}
onMounted(load);
</script>
