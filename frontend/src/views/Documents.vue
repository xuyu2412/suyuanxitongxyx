<template>
  <div>
    <PageHead eyebrow="DOCUMENT ANCHOR / 单证存证" title="电子单证存证与防伪验真"
      desc="链下保存单证原件并提取 SHA-256 指纹，指纹随流转事件锚定上链；验真时重算哈希与链上锚点比对。">
      <template #actions><button class="btn ghost" @click="load">↻ 刷新单证</button></template>
    </PageHead>

    <div class="grid g2" style="margin-bottom:16px">
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>上传单证生成指纹</h3>
        <p class="card-sub">原件保存在 backend/uploads/，链上只存哈希指纹，兼顾隐私与可验证性。</p>
        <div v-if="uploadMsg" :class="['notice', uploadOk ? '' : 'bad']">{{ uploadMsg }}</div>
        <div class="field"><label>选择文件 wenjian</label><input type="file" @change="onUploadFile" /></div>
        <button class="btn primary" :disabled="!uploadFile || uploading" @click="upload">{{ uploading ? '计算中…' : '上传并生成 SHA-256 指纹' }}</button>
        <div v-if="uploaded" class="kv" style="margin-top:14px">
          <span class="k">文件名</span><span class="v">{{ uploaded.docName }}</span>
          <span class="k">指纹</span><span class="v">{{ uploaded.docHash }}</span>
          <span class="k">大小</span><span class="v">{{ uploaded.size }} bytes</span>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title"><span class="bar"></span>原件防伪验真</h3>
        <p class="card-sub">把文件指纹与链上锚点比对；改动一个字也会导致指纹失配。</p>
        <div v-if="verifyMsg" :class="['notice', verifyOk ? '' : 'bad']">{{ verifyMsg }}</div>
        <div class="field"><label>限定溯源码（选填）</label>
          <select v-model="verifyBatch"><option value="">全链检索</option><option v-for="b in batches" :key="b.batchId" :value="b.batchId">{{ b.batchId }}</option></select>
        </div>
        <div class="field"><label>待验真文件</label><input type="file" @change="onVerifyFile" /></div>
        <button class="btn primary" :disabled="!verifyFile || verifying" @click="verify">{{ verifying ? '比对中…' : '执行验真' }}</button>
        <div v-if="verified" class="kv" style="margin-top:14px">
          <span class="k">结论</span><span class="v" :style="{ color: verified.passed ? '#3f6392' : '#b2605c' }">{{ verified.status }}</span>
          <span class="k">待检指纹</span><span class="v">{{ verified.uploadHash }}</span>
          <span class="k">命中锚点</span><span class="v">{{ verified.matched.length }} 条</span>
        </div>
      </div>
    </div>

    <div class="grid left-wide">
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>链下单证列表</h3>
        <table class="table">
          <thead><tr><th>文件</th><th>SHA-256 指纹</th><th>大小</th><th>上传时间</th><th></th></tr></thead>
          <tbody>
            <tr v-for="d in docs" :key="d.docId">
              <td>{{ d.docName }}</td>
              <td class="mono dim">{{ shortHash(d.docHash, 18, 10) }}</td>
              <td class="mono dim">{{ d.size }}</td>
              <td class="mono dim">{{ d.uploadedAt?.slice(0, 19).replace('T', ' ') }}</td>
              <td>
                <button class="btn small ghost" @click="useDoc(d)">填入上链</button>
                <a class="btn small ghost" style="margin-left:6px" :href="`/api/danzheng/xiazai/${d.docId}`">下载</a>
              </td>
            </tr>
            <tr v-if="!docs.length"><td colspan="5" class="empty">暂无单证</td></tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <h3 class="card-title"><span class="bar"></span>链上单证锚点</h3>
        <p class="card-sub">来自联盟链账本中携带 docHash 的业务交易。</p>
        <div v-for="(a, i) in anchors" :key="i" style="padding:9px 0;border-bottom:1px solid #eef1f6;font-size:12px">
          <div style="display:flex;justify-content:space-between"><span class="mono hl">#{{ a.height }}</span><span class="mono dim">{{ formatTime(a.timestamp) }}</span></div>
          <div style="margin-top:4px">{{ a.docName }} · {{ a.batchId }}</div>
          <div class="mono dim" style="font-size:10.5px;word-break:break-all">{{ a.docHash }}</div>
        </div>
        <div v-if="!anchors.length" class="empty">链上暂无单证锚点</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import PageHead from '../components/PageHead.vue';
import { api, shortHash, formatTime } from '../api';

const docs = ref([]); const batches = ref([]); const ledger = ref({ blocks: [] });
const uploadFile = ref(null); const verifyFile = ref(null);
const uploading = ref(false); const verifying = ref(false);
const uploadMsg = ref(''); const uploadOk = ref(false); const uploaded = ref(null);
const verifyMsg = ref(''); const verifyOk = ref(false); const verified = ref(null);
const verifyBatch = ref('');

const anchors = computed(() => {
  const list = [];
  for (const block of ledger.value.blocks || []) {
    for (const tx of block.txs || []) {
      if (tx.docHash) list.push({ height: block.header.height, batchId: tx.batchId, docName: tx.docName, docHash: tx.docHash, timestamp: tx.timestamp });
    }
  }
  return list.reverse();
});

async function load() {
  const r = await Promise.allSettled([api.documents(), api.batches(), api.ledger()]);
  if (r[0].status === 'fulfilled') docs.value = r[0].value.shuju || [];
  if (r[1].status === 'fulfilled') batches.value = r[1].value.shuju || [];
  if (r[2].status === 'fulfilled') ledger.value = r[2].value;
}
const onUploadFile = (e) => { uploadFile.value = e.target.files[0] || null; };
const onVerifyFile = (e) => { verifyFile.value = e.target.files[0] || null; };
async function upload() {
  uploading.value = true; uploadMsg.value = '';
  try {
    const form = new FormData(); form.append('wenjian', uploadFile.value);
    const res = await api.uploadDocument(form);
    uploaded.value = res.shuju; uploadOk.value = true; uploadMsg.value = '单证存证成功，已生成 SHA-256 指纹';
    await load();
  } catch (e) { uploadOk.value = false; uploadMsg.value = e.message; }
  finally { uploading.value = false; }
}
async function verify() {
  verifying.value = true; verifyMsg.value = '';
  try {
    const form = new FormData(); form.append('wenjian', verifyFile.value);
    if (verifyBatch.value) form.append('batchId', verifyBatch.value);
    verified.value = await api.verifyDocument(form);
    verifyOk.value = verified.value.passed; verifyMsg.value = verified.value.message;
  } catch (e) { verifyOk.value = false; verifyMsg.value = e.message; }
  finally { verifying.value = false; }
}
function useDoc(d) {
  uploadMsg.value = `已生成指纹，请到「流转上链」页填写附带单证：${d.docName} / ${d.docHash.slice(0, 16)}…`;
  uploadOk.value = true;
}
onMounted(load);
</script>
