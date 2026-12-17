<template>
  <el-card shadow="never" class="shangpinjiandang sy-kapian sy-kapian-man">
    <template #header>
      <div class="sy-mokuaitoubu">
        <span class="sy-mokuaibiaoti">跨境商品档案</span>
        <el-button link type="primary" size="small" @click="tianruShiliShuju">
          填入演示示例
        </el-button>
      </div>
    </template>

    <!-- 新建商品批次建档表单 -->
    <el-form
      ref="biaodanShili"
      :model="jiandangBiaodan"
      :rules="biaodanGuize"
      label-width="86px"
      size="small"
      class="jiandangbiaodan"
    >
      <el-form-item label="商品编码" prop="shangpinBianma">
        <el-input
          v-model="jiandangBiaodan.shangpinBianma"
          placeholder="例如 SKU-AUS-001"
          clearable
        />
      </el-form-item>

      <el-form-item label="商品名称" prop="shangpinMingcheng">
        <el-input
          v-model="jiandangBiaodan.shangpinMingcheng"
          placeholder="例如 澳洲进口成人全脂奶粉"
          clearable
        />
      </el-form-item>

      <el-row :gutter="10">
        <el-col :span="12">
          <el-form-item label="原产地">
            <el-input
              v-model="jiandangBiaodan.yuanchandi"
              placeholder="默认：澳大利亚"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="包装规格">
            <el-input
              v-model="jiandangBiaodan.guige"
              placeholder="默认：标准包装"
              clearable
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-row :gutter="10">
        <el-col :span="12">
          <el-form-item label="生产批次号">
            <el-input
              v-model="jiandangBiaodan.piciHao"
              placeholder="留空自动生成"
              clearable
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="溯源码">
            <el-input
              v-model="jiandangBiaodan.suyuanMa"
              placeholder="留空自动分配"
              clearable
            />
          </el-form-item>
        </el-col>
      </el-row>

      <el-form-item>
        <el-button
          type="primary"
          :loading="tijiaoZhong"
          @click="tijiaoJiandang"
        >
          保存档案并生成溯源码
        </el-button>
        <el-button @click="chongzhiBiaodan">清空</el-button>
      </el-form-item>
    </el-form>

    <!-- 已建档商品查询与点选列表 -->
    <div class="liebiaoquyu">
      <div class="sousuolan">
        <el-input
          v-model="sousuoGuanjianci"
          placeholder="按溯源码搜索"
          aria-label="按溯源码搜索已建档商品"
          size="small"
          clearable
          @keyup.enter="jiazaiShangpinLiebiao"
          @clear="jiazaiShangpinLiebiao"
        />
        <el-button size="small" :loading="jiazaiZhong" @click="jiazaiShangpinLiebiao">
          查询
        </el-button>
      </div>

      <el-table
        v-loading="jiazaiZhong"
        :data="zhanshiShangpinLiebiao"
        border
        size="small"
        row-key="suyuanMa"
        class="sy-biaoge-man"
        :row-class-name="huoquHangYangshi"
        empty-text="暂无商品档案，请先建档"
        @row-click="chuliDianjiHang"
      >
        <el-table-column label="溯源码" width="136">
          <template #default="{ row }">
            <span class="sy-dengkuan suyuanma-wenben">{{ row.suyuanMa }}</span>
          </template>
        </el-table-column>

        <el-table-column label="商品名称 / 批次" min-width="150">
          <template #default="{ row }">
            <div class="shangpin-ming">{{ row.shangpinMingcheng }}</div>
            <div class="shangpin-fuxinxi">
              {{ row.shangpinBianma }} · {{ row.yuanchandi }}
            </div>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="80" align="center">
          <template #default="{ row }">
            <el-tag
              v-if="row.suyuanMa === xuanzhongSuyuanMa"
              type="success"
              effect="dark"
              size="small"
            >
              已选用
            </el-tag>
            <el-button
              v-else
              link
              type="primary"
              size="small"
              :aria-label="`选用溯源码 ${row.suyuanMa}`"
              @click.stop="xuanzeShangpin(row)"
            >
              选用
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </el-card>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  huoquShangpinLiebiao,
  chuangjianShangpinDangan,
} from '../../api/shangpinApi.js';

const props = defineProps({
  xuanzhongSuyuanMa: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['xuanzhong']);

const biaodanShili = ref(null);
const jiazaiZhong = ref(false);
const tijiaoZhong = ref(false);
const sousuoGuanjianci = ref('');
const shangpinLiebiao = ref([]);

const jiandangBiaodan = reactive({
  shangpinBianma: '',
  shangpinMingcheng: '',
  yuanchandi: '',
  guige: '',
  piciHao: '',
  suyuanMa: '',
});

const biaodanGuize = {
  shangpinBianma: [
    { required: true, message: '请输入商品编码', trigger: 'blur' },
  ],
  shangpinMingcheng: [
    { required: true, message: '请输入商品名称', trigger: 'blur' },
  ],
};

// 将最新建档的商品排在列表最前，便于点选
const zhanshiShangpinLiebiao = computed(() => {
  return [...shangpinLiebiao.value].reverse();
});

// 加载已建档跨境商品列表
async function jiazaiShangpinLiebiao() {
  jiazaiZhong.value = true;
  try {
    const jieguo = await huoquShangpinLiebiao(sousuoGuanjianci.value);
    shangpinLiebiao.value = jieguo.shuju || [];

    // 首次加载时若尚未选中任何商品，自动默认选用最新一条
    if (!props.xuanzhongSuyuanMa && shangpinLiebiao.value.length > 0) {
      const zuixinShangpin = shangpinLiebiao.value[shangpinLiebiao.value.length - 1];
      emit('xuanzhong', zuixinShangpin);
    }
  } catch (err) {
    ElMessage.error(err.message || '读取商品档案失败');
  } finally {
    jiazaiZhong.value = false;
  }
}

// 一键填入演示商品数据
function tianruShiliShuju() {
  const suijiWei = String(Math.floor(100 + Math.random() * 900));
  jiandangBiaodan.shangpinBianma = `SKU-AUS-${suijiWei}`;
  jiandangBiaodan.shangpinMingcheng = '澳洲进口婴幼儿配方奶粉';
  jiandangBiaodan.yuanchandi = '澳大利亚墨尔本';
  jiandangBiaodan.guige = '900g/罐 × 6';
  jiandangBiaodan.piciHao = `BATCH-2026-${suijiWei}`;
  jiandangBiaodan.suyuanMa = '';
}

// 清空建档表单
function chongzhiBiaodan() {
  biaodanShili.value?.resetFields();
  jiandangBiaodan.yuanchandi = '';
  jiandangBiaodan.guige = '';
  jiandangBiaodan.piciHao = '';
  jiandangBiaodan.suyuanMa = '';
}

// 提交创建新商品档案
async function tijiaoJiandang() {
  const jiaoyanTongguo = await biaodanShili.value?.validate().catch(() => false);
  if (!jiaoyanTongguo) {
    return;
  }

  tijiaoZhong.value = true;
  try {
    const jieguo = await chuangjianShangpinDangan({ ...jiandangBiaodan });
    const xinShangpin = jieguo.shuju;
    ElMessage.success(`建档成功，溯源码：${xinShangpin.suyuanMa}`);

    chongzhiBiaodan();
    sousuoGuanjianci.value = '';
    await jiazaiShangpinLiebiao();
    emit('xuanzhong', xinShangpin);
  } catch (err) {
    ElMessage.error(err.message || '商品建档失败');
  } finally {
    tijiaoZhong.value = false;
  }
}

// 选中商品并同步给右侧流转表单
function xuanzeShangpin(shangpin) {
  console.log('+-+-++-+--+-', '切换当前流转商品:', shangpin.suyuanMa);
  emit('xuanzhong', shangpin);
}

function chuliDianjiHang(hang) {
  xuanzeShangpin(hang);
}

// 高亮当前选中商品所在表格行
function huoquHangYangshi({ row }) {
  if (row.suyuanMa === props.xuanzhongSuyuanMa) {
    return 'dangqian-xuanzhonghang sy-cursor';
  }
  return 'sy-cursor';
}

onMounted(() => {
  jiazaiShangpinLiebiao();
});
</script>

<style scoped>
.jiandangbiaodan {
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(60, 60, 67, 0.08);
}

.liebiaoquyu {
  margin-top: 14px;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.sousuolan {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.suyuanma-wenben {
  font-size: 12px;
  font-weight: 600;
  color: #007aff;
}

.shangpin-ming {
  font-size: 13px;
  font-weight: 500;
  color: var(--sy-zhuzi);
}

.shangpin-fuxinxi {
  margin-top: 2px;
  font-size: 11px;
  color: var(--sy-cizi);
}

:deep(.dangqian-xuanzhonghang) {
  background-color: rgba(0, 122, 255, 0.08) !important;
}
</style>
