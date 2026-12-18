<template>
  <div>
    <PageHead eyebrow="OFF-CHAIN REGISTRY / 批次建档" title="跨境商品批次建档"
      desc="链下登记商品基础档案并分配唯一溯源码 QG-YYYY-NNNN；批次本身不直接上链，后续各环节流转事件才写入联盟链。">
      <template #actions><button class="btn ghost" @click="load">↻ 刷新列表</button></template>
    </PageHead>

    <div class="grid left-wide">
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>已建档批次</h3>
        <p class="card-sub">溯源码在链下档案与链上历史交易中双重排重，避免重复建档。</p>
        <table class="table">
          <thead><tr><th>溯源码</th><th>商品名称</th><th>商品编码</th><th>原产地</th><th>规格</th><th>建档时间</th><th></th></tr></thead>
          <tbody>
            <tr v-for="b in batches" :key="b.batchId">
              <td class="mono hl">{{ b.batchId }}</td>
              <td>{{ b.productName }}</td>
              <td class="mono dim">{{ b.productCode }}</td>
              <td>{{ b.origin }}</td>
              <td class="dim">{{ b.spec }}</td>
              <td class="mono dim">{{ b.createdAt?.slice(0, 19).replace('T', ' ') }}</td>
              <td><button class="btn small ghost" @click="query(b.batchId)">查溯源</button></td>
            </tr>
            <tr v-if="!batches.length"><td colspan="7" class="empty">暂无批次档案，请在右侧建档</td></tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <h3 class="card-title"><span class="bar"></span>新建批次档案</h3>
        <p class="card-sub">留空溯源码将自动生成，例如 QG-2026-0001。</p>
        <div v-if="message" :class="['notice', ok ? '' : 'bad']">{{ message }}</div>
        <div class="field"><label>商品编码 productCode *</label><input v-model="form.productCode" placeholder="SG-COFFEE-250G" /></div>
        <div class="field"><label>商品名称 productName *</label><input v-model="form.productName" placeholder="新加坡进口精品咖啡豆" /></div>
        <div class="grid g2" style="gap:0 12px">
          <div class="field"><label>原产地</label><input v-model="form.origin" placeholder="新加坡" /></div>
          <div class="field"><label>规格</label><input v-model="form.spec" placeholder="250g/袋" /></div>
        </div>
        <div class="field"><label>贸易方式</label><input v-model="form.category" placeholder="跨境一般贸易" /></div>
        <div class="field"><label>自定义溯源码（选填）</label><input v-model="form.batchId" placeholder="留空自动生成" /><span class="hint">格式建议 QG-2026-0001</span></div>
        <button class="btn primary" style="width:100%" :disabled="saving" @click="submit">{{ saving ? '提交中…' : '创建批次档案' }}</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import PageHead from '../components/PageHead.vue';
import { api } from '../api';

const router = useRouter();
const batches = ref([]);
const form = ref({ productCode: '', productName: '', origin: '', spec: '', category: '', batchId: '' });
const message = ref(''); const ok = ref(false); const saving = ref(false);

async function load() {
  try { batches.value = (await api.batches()).shuju || []; } catch (e) { message.value = e.message; ok.value = false; }
}
async function submit() {
  saving.value = true; message.value = '';
  try {
    const result = await api.createBatch(form.value);
    ok.value = true; message.value = `建档成功：${result.shuju.batchId}`;
    form.value = { productCode: '', productName: '', origin: '', spec: '', category: '', batchId: '' };
    await load();
  } catch (e) { ok.value = false; message.value = e.message; }
  finally { saving.value = false; }
}
function query(id) { router.push({ path: '/trace', query: { batchId: id } }); }
onMounted(load);
</script>
