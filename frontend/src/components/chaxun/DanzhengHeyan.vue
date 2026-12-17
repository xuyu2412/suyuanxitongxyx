<template>
  <el-card shadow="never" class="danzhengheyan sy-kapian sy-kapian-man">
    <template #header>
      <div class="sy-mokuaitoubu">
        <span class="sy-mokuaibiaoti">电子单证原件防伪验真</span>
      </div>
    </template>

    <!-- 校验范围设置：可选绑定溯源码，留空则全链扫描 -->
    <div class="fanweiqu sy-jianju-xia">
      <label for="heyanSuyuanInput" class="fanwei-biaoqian">比对溯源码范围</label>
      <div class="fanwei-shuru">
        <el-input
          id="heyanSuyuanInput"
          v-model="fanweiSuyuanMa"
          placeholder="留空扫描全链，或填入如 FTP-2026-0001"
          size="small"
          clearable
        />
        <el-button size="small" @click="qingkongFanwei">全链盲查</el-button>
      </div>
    </div>

    <!-- 拖拽上传验真区域 -->
    <el-upload
      ref="heyanShangchuanZujian"
      drag
      action="#"
      :auto-upload="true"
      :show-file-list="false"
      :before-upload="jiaoyanDaijianWenjian"
      :http-request="zhixingHeyan"
      :class="['heyan-tuozhuaiqu', { 'tuozhuai-manping': !heyanJieguo && !heyanZhong && !heyanCuowu }]"
    >
      <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
      <div class="el-upload__text">
        将单证原件拖到此处，或 <em>点击选择文件立即验真</em>
      </div>
      <template #tip>
        <div class="el-upload__tip">
          仅做内存 SHA-256 指纹比对（≤ 10MB，不保存文件）
        </div>
      </template>
    </el-upload>

    <!-- 验真进度或报错 -->
    <transition name="sy-danru" mode="out-in">
      <div v-if="heyanZhong" key="jiazai" class="heyan-jiazai sy-jianju-shang">
        <el-alert title="正在重算文件 SHA-256 指纹并扫描健康链节点..." type="info" show-icon :closable="false" />
      </div>

      <div v-else-if="heyanCuowu" key="cuowu" class="sy-jianju-shang">
        <el-alert :title="heyanCuowu" type="error" show-icon :closable="false" />
      </div>

      <!-- 验真结论与哈希雪崩对比面板 -->
      <div v-else-if="heyanJieguo" key="jieguo" class="jieguo-mianban sy-jianju-shang">
      <el-result
        :icon="huoquJieguoTubiao(heyanJieguo.zhuangtai)"
        :title="huoquJieguoBiaoti(heyanJieguo.zhuangtai)"
        :sub-title="heyanJieguo.xiaoxi"
      />

      <!-- 指纹对比明细 -->
      <div class="zhiwen-duibi">
        <div class="duibi-hang">
          <span class="duibi-biaoqian">待检文件：</span>
          <strong>{{ heyanJieguo.shangchuanWenjianming }}</strong>
        </div>

        <div class="duibi-hang">
          <span class="duibi-biaoqian">本次实算 SHA-256：</span>
          <div
            :class="[
              'duibi-haxi',
              'sy-dengkuan',
              heyanJieguo.heyanTongguo ? 'haxi-yizhi' : 'haxi-yichang',
            ]"
          >
            {{ heyanJieguo.shangchuanHash }}
          </div>
        </div>

        <!-- 命中区块链存证记录 -->
        <div v-if="heyanJieguo.pipeiJilu && heyanJieguo.pipeiJilu.length > 0" class="pipei-liebiao">
          <div class="duibi-biaoqian">命中的链上存证区块：</div>
          <div
            v-for="jilu in heyanJieguo.pipeiJilu"
            :key="`${jilu.qukuaiSuoyin}-${jilu.danzhengHash}`"
            class="pipei-ka"
          >
            <div>
              <el-tag type="success" size="small">区块 #{{ jilu.qukuaiSuoyin }}</el-tag>
              <strong class="jilu-ma">{{ jilu.suyuanMa }}</strong>
              <span class="jilu-xinxi">
                · {{ jilu.huanjieMingcheng }}（{{ jilu.caozuoJuese }}）
              </span>
            </div>
            <div class="jilu-wenjian">存证原件名：{{ jilu.danzhengMingcheng || '-' }}</div>
          </div>
        </div>

        <!-- 指纹不匹配时并排展示链上原始指纹供肉眼比对 -->
        <div
          v-if="heyanJieguo.lianshangDanzhengLiebiao && heyanJieguo.lianshangDanzhengLiebiao.length > 0"
          class="pipei-liebiao"
        >
          <div class="duibi-biaoqian">链上存证的原始指纹（{{ heyanJieguo.suyuanMa }}）：</div>
          <div
            v-for="jilu in heyanJieguo.lianshangDanzhengLiebiao"
            :key="`${jilu.qukuaiSuoyin}-${jilu.danzhengHash}`"
            class="pipei-ka pipei-ka-jinggao"
          >
            <div>
              <el-tag type="warning" size="small">区块 #{{ jilu.qukuaiSuoyin }}</el-tag>
              <strong class="jilu-ma">{{ jilu.danzhengMingcheng || '电子单证' }}</strong>
              <span class="jilu-xinxi">· {{ jilu.huanjieMingcheng }}</span>
            </div>
            <div class="duibi-haxi sy-dengkuan haxi-yuanshi">
              {{ jilu.danzhengHash }}
            </div>
          </div>
        </div>
      </div>
    </div>
    </transition>
  </el-card>
</template>

<script setup>
import { ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import { heyanDanzhengWenjian } from '../../api/danzhengApi.js';

const props = defineProps({
  morenSuyuanMa: {
    type: String,
    default: '',
  },
});

const heyanShangchuanZujian = ref(null);
const fanweiSuyuanMa = ref(props.morenSuyuanMa || '');
const heyanZhong = ref(false);
const heyanCuowu = ref('');
const heyanJieguo = ref(null);

watch(
  () => props.morenSuyuanMa,
  (xinMa) => {
    fanweiSuyuanMa.value = xinMa || '';
  }
);

function qingkongFanwei() {
  fanweiSuyuanMa.value = '';
}

// 校验待检单证大小与非空性
function jiaoyanDaijianWenjian(wenjian) {
  if (!wenjian || wenjian.size === 0) {
    ElMessage.warning('请上传非空的待验真单证文件');
    return false;
  }
  if (wenjian.size > 10 * 1024 * 1024) {
    ElMessage.warning('待检文件大小不能超过 10MB');
    return false;
  }
  return true;
}

// 提交待检文件至 POST /api/danzheng/heyan 进行 SHA-256 指纹对比
async function zhixingHeyan(qingqiuDuixiang) {
  heyanZhong.value = true;
  heyanCuowu.value = '';

  try {
    const jieguo = await heyanDanzhengWenjian(qingqiuDuixiang.file, fanweiSuyuanMa.value);
    heyanJieguo.value = jieguo;
    console.log(
      '*-*-*-*------****-----',
      '单证验真完成，状态:',
      jieguo.zhuangtai,
      '通过:',
      jieguo.heyanTongguo
    );

    if (jieguo.heyanTongguo) {
      ElMessage.success('验真通过：原件指纹与区块链存证一致');
    } else {
      ElMessage.warning(jieguo.xiaoxi || '未通过防伪验真');
    }
  } catch (err) {
    heyanCuowu.value = err.message || '单证验真请求失败';
    ElMessage.error(heyanCuowu.value);
  } finally {
    heyanZhong.value = false;
    heyanShangchuanZujian.value?.clearFiles();
  }
}

function huoquJieguoTubiao(zhuangtai) {
  if (zhuangtai === 'yizhi') {
    return 'success';
  }
  if (zhuangtai === 'lian_yichang' || zhuangtai === 'wu_cunzheng') {
    return 'warning';
  }
  return 'error';
}

function huoquJieguoBiaoti(zhuangtai) {
  const biaotiBiao = {
    yizhi: '验真通过（文件未被篡改）',
    lian_yichang: '指纹命中，但底层链校验异常',
    yicuangai: '验真警报：指纹不匹配（疑似被篡改）',
    wu_cunzheng: '该溯源码暂无单证存证记录',
    weizhaodao: '全链未查到匹配的存证指纹',
  };
  return biaotiBiao[zhuangtai] || '验真完成';
}
</script>

<style scoped>
.fanwei-biaoqian {
  display: block;
  font-size: 12px;
  color: #606266;
  margin-bottom: 6px;
}

.fanwei-shuru {
  display: flex;
  gap: 8px;
}

.heyan-tuozhuaiqu :deep(.el-upload) {
  width: 100%;
}

.heyan-tuozhuaiqu :deep(.el-upload-dragger) {
  width: 100%;
  padding: 24px 16px;
  border-radius: 12px;
  border: 1.5px dashed rgba(60, 60, 67, 0.2);
  background-color: rgba(242, 244, 248, 0.56);
  transition: border-color 0.22s ease, background-color 0.22s ease, box-shadow 0.22s ease, transform 0.2s var(--sy-tanxing-quxian);
}

.tuozhuai-manping {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.tuozhuai-manping :deep(.el-upload) {
  flex: 1;
  display: flex;
}

.tuozhuai-manping :deep(.el-upload-dragger) {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 260px;
}

.heyan-tuozhuaiqu :deep(.el-upload-dragger:hover),
.heyan-tuozhuaiqu :deep(.el-upload-dragger.is-dragover) {
  border-color: #007aff;
  background-color: rgba(0, 122, 255, 0.05);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.14);
}

.jieguo-mianban {
  border-top: 1px solid rgba(60, 60, 67, 0.08);
  padding-top: 6px;
}

.jieguo-mianban :deep(.el-result) {
  padding: 14px 8px;
}

.zhiwen-duibi {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  background-color: rgba(242, 244, 248, 0.72);
  border: 1px solid rgba(60, 60, 67, 0.08);
  font-size: 12px;
}

.duibi-biaoqian {
  color: var(--sy-cizi);
  margin-bottom: 4px;
}

.duibi-haxi {
  padding: 7px 9px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.5;
}

.haxi-yizhi {
  background-color: rgba(40, 205, 65, 0.1);
  color: #1f8f34;
  border: 1px solid rgba(40, 205, 65, 0.25);
}

.haxi-yichang {
  background-color: rgba(255, 59, 48, 0.09);
  color: #d92d20;
  border: 1px solid rgba(255, 59, 48, 0.24);
}

.haxi-yuanshi {
  margin-top: 6px;
  background-color: rgba(255, 149, 0, 0.1);
  color: #b25e00;
  border: 1px solid rgba(255, 149, 0, 0.25);
}

.pipei-liebiao {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pipei-ka {
  padding: 8px 10px;
  border-radius: 4px;
  background-color: #ffffff;
  border: 1px solid #e4e7ed;
}

.pipei-ka-jinggao {
  border-color: #f3d19e;
}

.jilu-ma {
  margin-left: 8px;
  color: #1f2d3d;
}

.jilu-xinxi {
  color: #606266;
}

.jilu-wenjian {
  margin-top: 4px;
  color: #606266;
}
</style>
