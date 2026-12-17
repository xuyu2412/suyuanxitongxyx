<template>
  <el-card shadow="never" class="liuzhuanshanglian sy-kapian sy-kapian-man">
    <template #header>
      <div class="sy-mokuaitoubu">
        <span class="sy-mokuaibiaoti">角色签名上链</span>
        <span v-if="dangqianJuesePeizhi" class="luyou-zhishi sy-shuzidenkuan">
          {{ dangqianJuesePeizhi.jiedianShuoming }} · Ed25519
        </span>
      </div>
    </template>

    <!-- 当前选中的跨境商品提示条 -->
    <el-alert
      v-if="!dangqianShangpin"
      title="请先在左侧选择或建档商品"
      type="warning"
      show-icon
      :closable="false"
      class="sy-jianju-xia"
    />
    <div v-else class="xuanzhong-shangpin-tiao sy-jianju-xia">
      <span class="tiao-biaoqian">当前商品</span>
      <span class="sy-dengkuan suyuanma-zhaiyao">{{ dangqianShangpin.suyuanMa }}</span>
      <strong class="shangpin-ming">{{ dangqianShangpin.shangpinMingcheng }}</strong>
      <span class="shangpin-fuxinxi">
        {{ dangqianShangpin.shangpinBianma }} · {{ dangqianShangpin.yuanchandi }}
      </span>
    </div>

    <!-- 流转录入表单 -->
    <el-form label-width="84px" class="liuzhuanbiaodan">
      <el-form-item label="操作角色">
        <el-radio-group v-model="shijianBiaodan.caozuoJuese" @change="chuliQiehuanJuese">
          <el-radio-button
            v-for="jueseXiang in jueseXuanxiangLiebiao"
            :key="jueseXiang.juese"
            :value="jueseXiang.juese"
          >
            {{ jueseXiang.mingcheng }}
          </el-radio-button>
        </el-radio-group>
      </el-form-item>

      <el-row :gutter="12">
        <el-col :xs="24" :md="12">
          <el-form-item label="流转环节">
            <el-select
              v-model="shijianBiaodan.huanjie"
              placeholder="选择流转环节"
              class="quan-kuan"
            >
              <el-option
                v-for="huanjieDaima in yunxuHuanjieLiebiao"
                :key="huanjieDaima"
                :label="`${huanjieMingchengZidian[huanjieDaima] || huanjieDaima} (${huanjieDaima})`"
                :value="huanjieDaima"
              />
            </el-select>
          </el-form-item>
        </el-col>

        <el-col :xs="24" :md="12">
          <el-form-item label="操作地点">
            <el-input
              v-model="shijianBiaodan.didian"
              placeholder="输入港口或仓库地点"
              clearable
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item label="附带单证">
        <div v-if="bangdingDanzheng" class="yibangding-tishi">
          <span class="danzheng-wenjianming">{{ bangdingDanzheng.danzhengMingcheng }}</span>
          <span class="sy-dengkuan danzheng-zhaiyao">
            {{ syDuanHaxi(bangdingDanzheng.danzhengHash) }}
          </span>
        </div>
        <span v-else class="weibangding-tishi">未绑定电子单证</span>
      </el-form-item>

      <el-form-item label="业务备注">
        <el-input
          v-model="shijianBiaodan.beizhu"
          type="textarea"
          :rows="4"
          placeholder="可选，例如：铅封号 SEAL-8891，冷链 -18℃"
        />
      </el-form-item>

      <el-form-item>
        <el-button
          type="primary"
          size="default"
          :loading="shanglianZhong"
          :disabled="!dangqianShangpin"
          @click="tijiaoShanglian"
        >
          角色签名并挖矿上链
        </el-button>
      </el-form-item>
    </el-form>

    <!-- 上链出块回执展示区 -->
    <transition name="sy-danru">
      <div v-if="zuixinHuizhi" class="huizhiquyu">
        <el-result
          icon="success"
          :title="`区块 #${zuixinHuizhi.qukuai?.index} 已签名上链并广播全网`"
          :sub-title="`出块节点：${zuixinHuizhi.shanglianJiedian}`"
        >
          <template #extra>
            <el-descriptions :column="1" border size="small" class="huizhi-miaoshu">
              <el-descriptions-item label="商品溯源码">
                <span class="sy-dengkuan">{{ zuixinHuizhi.qukuai?.data?.suyuanMa }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="流转环节 / 角色">
                {{ zuixinHuizhi.qukuai?.data?.huanjieMingcheng }}
                （{{ zuixinHuizhi.qukuai?.data?.caozuoJuese }}）
              </el-descriptions-item>
              <el-descriptions-item label="区块哈希">
                <span class="sy-dengkuan">{{ zuixinHuizhi.qukuai?.hash }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="PoW Nonce">
                <span class="sy-dengkuan sy-shuzidenkuan">{{ zuixinHuizhi.qukuai?.nonce }}</span>
              </el-descriptions-item>
              <el-descriptions-item
                v-if="zuixinHuizhi.qukuai?.data?.danzhengHash"
                label="上链单证指纹"
              >
                <span class="sy-dengkuan">{{ zuixinHuizhi.qukuai?.data?.danzhengHash }}</span>
              </el-descriptions-item>
            </el-descriptions>

            <div class="huizhi-tiaozhuan">
              <el-button type="primary" plain size="small" @click="tiaozhuanJiankong">
                前往节点监控页查看新区块
              </el-button>
              <el-button size="small" @click="tiaozhuanChaxun">
                前往扫码溯源页
              </el-button>
            </div>
          </template>
        </el-result>
      </div>
    </transition>
  </el-card>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  jueseXuanxiangLiebiao,
  huanjieMingchengZidian,
  syHuoquJuesePeizhi,
} from '../../peizhi/jueseZidian.js';
import { tijiaoSuyuanShijian } from '../../api/suyuanApi.js';
import { syDuanHaxi } from '../../gongju/syGeshihua.js';

const props = defineProps({
  dangqianShangpin: {
    type: Object,
    default: null,
  },
  bangdingDanzheng: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['shanglian-chenggong']);

const router = useRouter();
const shanglianZhong = ref(false);
const zuixinHuizhi = ref(null);

const morenJuese = jueseXuanxiangLiebiao[0];

const shijianBiaodan = reactive({
  caozuoJuese: morenJuese.juese,
  huanjie: morenJuese.yunxuHuanjie[0],
  didian: morenJuese.morenDidian,
  beizhu: '',
});

const dangqianJuesePeizhi = computed(() => {
  return syHuoquJuesePeizhi(shijianBiaodan.caozuoJuese);
});

const yunxuHuanjieLiebiao = computed(() => {
  return dangqianJuesePeizhi.value?.yunxuHuanjie || [];
});

// 切换角色时同步联动允许的流转环节与默认操作地点
function chuliQiehuanJuese(xinJuese) {
  const peizhi = syHuoquJuesePeizhi(xinJuese);
  if (!peizhi) {
    return;
  }
  shijianBiaodan.huanjie = peizhi.yunxuHuanjie[0] || '';
  shijianBiaodan.didian = peizhi.morenDidian || '';
  console.log('+-+-++-+--+-', '切换操作角色:', xinJuese, '允许环节:', peizhi.yunxuHuanjie);
}

// 提交角色流转事件（含 Ed25519 签名与可选单证指纹）
async function tijiaoShanglian() {
  if (!props.dangqianShangpin?.suyuanMa) {
    ElMessage.warning('请先在左侧选择或建档一件跨境商品');
    return;
  }
  if (!shijianBiaodan.huanjie) {
    ElMessage.warning('请选择流转环节');
    return;
  }
  if (!shijianBiaodan.didian.trim()) {
    ElMessage.warning('请填写操作地点');
    return;
  }

  shanglianZhong.value = true;
  try {
    const qingqiuShuju = {
      suyuanMa: props.dangqianShangpin.suyuanMa,
      caozuoJuese: shijianBiaodan.caozuoJuese,
      huanjie: shijianBiaodan.huanjie,
      didian: shijianBiaodan.didian.trim(),
      beizhu: shijianBiaodan.beizhu.trim(),
      danzhengMingcheng: props.bangdingDanzheng?.danzhengMingcheng || '',
      danzhengHash: props.bangdingDanzheng?.danzhengHash || '',
    };

    const jieguo = await tijiaoSuyuanShijian(qingqiuShuju);
    zuixinHuizhi.value = jieguo;
    ElMessage.success(`已通过 ${dangqianJuesePeizhi.value?.mingcheng} 节点出块 #${jieguo.qukuai?.index}`);
    shijianBiaodan.beizhu = '';
    emit('shanglian-chenggong', jieguo);
  } catch (err) {
    ElMessage.error(err.message || '流转事件上链失败');
  } finally {
    shanglianZhong.value = false;
  }
}

// 切换商品时清空上一件商品的出块回执，避免视觉混淆
watch(
  () => props.dangqianShangpin?.suyuanMa,
  (xinMa, jiuMa) => {
    if (xinMa !== jiuMa) {
      zuixinHuizhi.value = null;
    }
  }
);

function tiaozhuanJiankong() {
  router.push('/jiankong');
}

function tiaozhuanChaxun() {
  const suyuanMa = props.dangqianShangpin?.suyuanMa || '';
  router.push(suyuanMa ? { path: '/chaxun', query: { suyuanMa } } : '/chaxun');
}
</script>

<style scoped>
.luyou-zhishi {
  font-size: 12px;
  color: var(--sy-cizi);
}

.xuanzhong-shangpin-tiao {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  background-color: rgba(40, 205, 65, 0.08);
  border: 1px solid rgba(40, 205, 65, 0.22);
  font-size: 13px;
  color: var(--sy-zhuzi);
}

.tiao-biaoqian {
  font-size: 12px;
  font-weight: 600;
  color: #1f8f34;
}

.suyuanma-zhaiyao {
  font-weight: 600;
  color: #007aff;
}

.shangpin-ming {
  color: var(--sy-zhuzi);
}

.shangpin-fuxinxi {
  font-size: 12px;
  color: var(--sy-cizi);
}

.liuzhuanbiaodan {
  margin-top: 6px;
}

.liuzhuanbiaodan :deep(.el-form-item) {
  margin-bottom: 20px;
}

/* macOS 分段控制器样式（Segmented Control） */
.liuzhuanbiaodan :deep(.el-radio-group) {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background-color: rgba(118, 118, 128, 0.12);
}

.liuzhuanbiaodan :deep(.el-radio-button__inner) {
  border: none !important;
  border-radius: 7px !important;
  background: transparent;
  color: var(--sy-cizi);
  font-weight: 500;
  box-shadow: none !important;
  padding: 7px 14px;
  transition: background-color 0.2s var(--sy-tanxing-quxian), color 0.2s ease, box-shadow 0.2s ease;
}

.liuzhuanbiaodan :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  background-color: #ffffff;
  color: var(--sy-zhuzi);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12), 0 1px 1px rgba(0, 0, 0, 0.06) !important;
}

.quan-kuan {
  width: 100%;
}

.yibangding-tishi {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.danzheng-wenjianming {
  font-size: 13px;
  font-weight: 600;
  color: #1f8f34;
}

.danzheng-zhaiyao {
  font-size: 12px;
  color: var(--sy-cizi);
}

.weibangding-tishi {
  font-size: 12px;
  color: var(--sy-cizi);
}

.huizhiquyu {
  margin-top: 16px;
  border-top: 1px solid rgba(60, 60, 67, 0.08);
  padding-top: 8px;
}

.huizhi-miaoshu {
  text-align: left;
  margin-bottom: 12px;
}

.huizhi-tiaozhuan {
  display: flex;
  justify-content: center;
  gap: 10px;
}
</style>
