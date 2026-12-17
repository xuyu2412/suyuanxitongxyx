<template>
  <div class="suyuanchaxun sy-yemian">
    <div class="sy-yemiantoubu">
      <h2 class="sy-yemianbiaoti">消费者扫码溯源与单证验真</h2>
    </div>

    <!-- 顶部溯源码检索与快捷选用栏 -->
    <el-card shadow="never" class="jiansuoka sy-kapian sy-jianju-shang sy-jianju-xia">
      <div class="sousuohang">
        <el-input
          v-model="shuruSuyuanMa"
          placeholder="输入商品溯源码，例如 FTP-2026-0001"
          aria-label="输入商品溯源码"
          clearable
          class="suyuanma-shurukuang"
          @keyup.enter="chufaSousuo"
        />
        <el-button type="primary" :loading="chaxunZhong" @click="chufaSousuo">
          查询全链时间轴
        </el-button>
        <el-button :loading="chaxunZhong" @click="chushihuaCankaoShuju">
          刷新参考清单
        </el-button>
      </div>

      <!-- 快捷点选已有溯源码 -->
      <div class="kuaijiequ">
        <span class="kuaijie-biaoti">快捷直查：</span>
        <button
          v-for="shangpinXiang in zhanshiKuaijieLiebiao"
          :key="shangpinXiang.suyuanMa"
          type="button"
          :class="[
            'kuaijie-anniu',
            'sy-cursor',
            { 'kuaijie-jihuo': dangqianChaxunMa === shangpinXiang.suyuanMa },
          ]"
          :aria-pressed="dangqianChaxunMa === shangpinXiang.suyuanMa"
          @click="xuanzeKuaijieMa(shangpinXiang.suyuanMa)"
        >
          <span class="sy-dengkuan">{{ shangpinXiang.suyuanMa }}</span>
          <span v-if="shangpinXiang.shangpinMingcheng" class="kuaijie-ming">
            · {{ shangpinXiang.shangpinMingcheng }}
          </span>
        </button>
      </div>
    </el-card>

    <!-- 下方左右分栏：左侧全链时间轴，右侧单证防伪验真 -->
    <el-row :gutter="16" class="fenlanqu">
      <el-col :xs="24" :lg="14" class="fenlanlie">
        <SuyuanShijianzhou
          :chaxun-jieguo="chaxunJieguo"
          :chaxun-cuowu="chaxunCuowu"
          :jiazai-zhong="chaxunZhong"
          :danzheng-liebiao="danzhengLiebiao"
          @daoru-heyan="chuliDaoruHeyan"
        />
      </el-col>

      <el-col :xs="24" :lg="10" class="fenlanlie">
        <DanzhengHeyan :moren-suyuan-ma="heyanFanweiMa" />
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import SuyuanShijianzhou from '../components/chaxun/SuyuanShijianzhou.vue';
import DanzhengHeyan from '../components/chaxun/DanzhengHeyan.vue';
import { chaxunSuyuanShijianzhou } from '../api/suyuanApi.js';
import { huoquShangpinLiebiao } from '../api/shangpinApi.js';
import { huoquDanzhengLiebiao } from '../api/danzhengApi.js';

const route = useRoute();
const router = useRouter();

const shuruSuyuanMa = ref('');
const dangqianChaxunMa = ref('');
const heyanFanweiMa = ref('');
const chaxunZhong = ref(false);
const chaxunCuowu = ref('');
const chaxunJieguo = ref(null);

const shangpinLiebiao = ref([]);
const danzhengLiebiao = ref([]);

// 聚合已建档商品快捷入口，并保留历史示例 FTP-2026-0001 便于课堂直查旧链数据
const zhanshiKuaijieLiebiao = computed(() => {
  const fuben = [...shangpinLiebiao.value].reverse();
  const yihanMoren = fuben.some((xiang) => xiang.suyuanMa === 'FTP-2026-0001');
  if (!yihanMoren) {
    fuben.push({ suyuanMa: 'FTP-2026-0001', shangpinMingcheng: '历史示例 / 默认首单' });
  }
  return fuben.slice(0, 8);
});

// 拉取可选商品与链下单证清单供快捷点选与原件匹配下载
async function chushihuaCankaoShuju() {
  const [shangpinJieguo, danzhengJieguo] = await Promise.allSettled([
    huoquShangpinLiebiao(),
    huoquDanzhengLiebiao(),
  ]);

  if (shangpinJieguo.status === 'fulfilled') {
    shangpinLiebiao.value = shangpinJieguo.value.shuju || [];
  }
  if (danzhengJieguo.status === 'fulfilled') {
    danzhengLiebiao.value = danzhengJieguo.value.shuju || [];
  }
}

// 调用 GET /api/suyuan/:suyuanMa 聚合查询完整跨境溯源时间轴
async function zhixingSuyuanChaxun(mubiaoMa) {
  const qingliMa = (mubiaoMa || '').trim();
  if (!qingliMa) {
    ElMessage.warning('请先输入待查询的商品溯源码');
    return;
  }

  chaxunZhong.value = true;
  chaxunCuowu.value = '';
  dangqianChaxunMa.value = qingliMa;
  heyanFanweiMa.value = qingliMa;

  try {
    const jieguo = await chaxunSuyuanShijianzhou(qingliMa);
    chaxunJieguo.value = jieguo;
    console.log(
      '+++++++++++',
      '溯源时间轴查询完成:',
      qingliMa,
      '记录数:',
      jieguo.shijianzhou?.length || 0
    );
  } catch (err) {
    chaxunJieguo.value = null;
    chaxunCuowu.value = err.message || '溯源查询失败';
  } finally {
    chaxunZhong.value = false;
  }
}

// 点击查询按钮或回车时同步更新 URL query 并发起检索
function chufaSousuo() {
  const qingliMa = shuruSuyuanMa.value.trim();
  if (!qingliMa) {
    ElMessage.warning('请输入商品溯源码');
    return;
  }

  if (route.query.suyuanMa === qingliMa) {
    zhixingSuyuanChaxun(qingliMa);
  } else {
    router.replace({ path: '/chaxun', query: { suyuanMa: qingliMa } });
  }
}

function xuanzeKuaijieMa(suyuanMa) {
  shuruSuyuanMa.value = suyuanMa;
  chufaSousuo();
}

function chuliDaoruHeyan(suyuanMa) {
  heyanFanweiMa.value = suyuanMa;
  ElMessage.success(`已将验真范围锁定为 ${suyuanMa}，请右侧拖入待检单证`);
}

// 支持外部扫码链接 /chaxun?suyuanMa=... 直达自动查验
watch(
  () => route.query.suyuanMa,
  (xinMa) => {
    const guifanMa = typeof xinMa === 'string' ? xinMa.trim() : '';
    if (guifanMa) {
      shuruSuyuanMa.value = guifanMa;
      zhixingSuyuanChaxun(guifanMa);
    }
  },
  { immediate: true }
);

onMounted(() => {
  chushihuaCankaoShuju();
});
</script>

<style scoped>
.sousuohang {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.suyuanma-shurukuang {
  flex: 1;
  min-width: 240px;
}

.kuaijiequ {
  margin-top: 12px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.kuaijie-biaoti {
  font-size: 12px;
  color: #606266;
}

.kuaijie-anniu {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0, 122, 255, 0.22);
  background-color: rgba(0, 122, 255, 0.06);
  color: #007aff;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  transition: transform 0.18s var(--sy-tanxing-quxian), background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.kuaijie-anniu:hover,
.kuaijie-anniu:focus-visible {
  transform: translateY(-1px);
  border-color: #007aff;
  background-color: rgba(0, 122, 255, 0.13);
  outline: none;
}

.kuaijie-anniu:active {
  transform: scale(0.97);
}

.kuaijie-jihuo {
  background-color: #007aff;
  border-color: #007aff;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.28);
}

.kuaijie-jihuo:hover {
  background-color: #0062cc;
}

.kuaijie-ming {
  opacity: 0.88;
}

.fenlanqu {
  flex: 1;
  align-items: stretch;
  row-gap: 16px;
}

.fenlanlie {
  display: flex;
  flex-direction: column;
}
</style>
