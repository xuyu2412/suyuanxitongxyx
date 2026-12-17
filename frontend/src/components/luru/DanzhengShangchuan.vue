<template>
  <el-card shadow="never" class="danzhengshangchuan sy-kapian">
    <template #header>
      <div class="sy-mokuaitoubu">
        <span class="sy-mokuaibiaoti">电子单证存证（可选）</span>
        <el-button link type="primary" size="small" @click="dakaiLishiChouti">
          从已存证单证选取
        </el-button>
      </div>
    </template>

    <div class="shangchuan-zhuti">
      <div class="shangchuan-caozuohang">
        <el-upload
          ref="shangchuanZujian"
          action="#"
          :auto-upload="true"
          :show-file-list="false"
          :before-upload="jiaoyanWenjian"
          :http-request="zhixingShangchuan"
        >
          <el-button type="primary" plain :loading="shangchuanZhong">
            选择单证原件并计算 SHA-256 指纹
          </el-button>
        </el-upload>
        <span class="wenjian-yueshu">支持 10MB 以内任意文件</span>
      </div>

      <!-- 上传回执与绑定状态 -->
      <transition name="sy-danru">
        <div v-if="bangdingDanzheng" class="danzheng-huizhi">
          <div class="huizhi-dingbu">
            <div class="wenjian-mingcheng">
              <el-tag type="success" size="small">已绑定待上链</el-tag>
              <strong>{{ bangdingDanzheng.danzhengMingcheng }}</strong>
              <span class="wenjian-daxiao sy-shuzidenkuan">
                {{ syGeshihuaWenjianDaxiao(bangdingDanzheng.wenjianDaxiao) }}
              </span>
            </div>
            <div class="huizhi-caozuo">
              <el-link
                v-if="bangdingDanzheng.danzhengBianhao"
                type="primary"
                :href="pinjieXiazaiDizhi(bangdingDanzheng.danzhengBianhao)"
                target="_blank"
                underline="never"
              >
                下载原件测试
              </el-link>
              <el-button link type="danger" size="small" @click="qingchuDanzheng">
                清除绑定
              </el-button>
            </div>
          </div>

          <div class="zhiwen-hang">
            <span class="zhiwen-biaoqian">SHA-256：</span>
            <span class="zhiwen-zhi sy-dengkuan">{{ bangdingDanzheng.danzhengHash }}</span>
          </div>
        </div>
      </transition>
    </div>

    <!-- 已存证历史单证弹窗，方便快速复用历史原件 -->
    <el-dialog
      v-model="lishiTanchuangXianshi"
      title="链下已存证单证清单"
      width="680px"
    >
      <el-table
        v-loading="liebiaoJiazaiZhong"
        :data="lishiDanzhengLiebiao"
        border
        size="small"
        max-height="320"
        empty-text="暂无已存证单证记录"
      >
        <el-table-column prop="danzhengMingcheng" label="单证原件名称" min-width="150" />
        <el-table-column label="SHA-256 指纹" min-width="180">
          <template #default="{ row }">
            <span class="sy-dengkuan" :title="row.danzhengHash">
              {{ syDuanHaxi(row.danzhengHash) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="大小" width="84" align="right">
          <template #default="{ row }">
            <span class="sy-shuzidenkuan">{{ syGeshihuaWenjianDaxiao(row.wenjianDaxiao) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="130" align="center">
          <template #default="{ row }">
            <el-link
              type="primary"
              :href="pinjieXiazaiDizhi(row.danzhengBianhao)"
              target="_blank"
              underline="never"
            >
              下载
            </el-link>
            <el-button
              link
              type="success"
              size="small"
              class="xuanze-anniu"
              @click="xuanzeLishiDanzheng(row)"
            >
              选用此单证
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-dialog>
  </el-card>
</template>

<script setup>
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  shangchuanDanzhengWenjian,
  huoquDanzhengLiebiao,
  pinjieXiazaiDizhi,
} from '../../api/danzhengApi.js';
import {
  syDuanHaxi,
  syGeshihuaWenjianDaxiao,
} from '../../gongju/syGeshihua.js';

defineProps({
  bangdingDanzheng: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(['shangchuan-chenggong', 'qingchu-danzheng']);

const shangchuanZujian = ref(null);
const shangchuanZhong = ref(false);
const lishiTanchuangXianshi = ref(false);
const liebiaoJiazaiZhong = ref(false);
const lishiDanzhengLiebiao = ref([]);

// 校验待上传单证大小与非空性（与后端 10MB 限制保持一致）
function jiaoyanWenjian(wenjian) {
  if (!wenjian || wenjian.size === 0) {
    ElMessage.warning('请选择非空的单证文件');
    return false;
  }
  const zuidaxianzhi = 10 * 1024 * 1024;
  if (wenjian.size > zuidaxianzhi) {
    ElMessage.warning('单证文件大小不能超过 10MB');
    return false;
  }
  return true;
}

// 自定义上传逻辑：提交给 Express /api/danzheng/shangchuan
async function zhixingShangchuan(qingqiuDuixiang) {
  shangchuanZhong.value = true;
  try {
    const jieguo = await shangchuanDanzhengWenjian(qingqiuDuixiang.file);
    ElMessage.success(jieguo.xiaoxi || '单证指纹提取成功');
    emit('shangchuan-chenggong', jieguo.shuju);
  } catch (err) {
    ElMessage.error(err.message || '单证上传失败');
  } finally {
    shangchuanZhong.value = false;
    shangchuanZujian.value?.clearFiles();
  }
}

// 打开已存证单证清单弹窗
async function dakaiLishiChouti() {
  lishiTanchuangXianshi.value = true;
  liebiaoJiazaiZhong.value = true;
  try {
    const jieguo = await huoquDanzhengLiebiao();
    const shuju = jieguo.shuju || [];
    lishiDanzhengLiebiao.value = [...shuju].reverse();
  } catch (err) {
    ElMessage.error(err.message || '获取单证清单失败');
  } finally {
    liebiaoJiazaiZhong.value = false;
  }
}

function xuanzeLishiDanzheng(danzheng) {
  console.log('+-+-++-+--+-', '选用已存证单证:', danzheng.danzhengMingcheng);
  emit('shangchuan-chenggong', danzheng);
  lishiTanchuangXianshi.value = false;
}

function qingchuDanzheng() {
  emit('qingchu-danzheng');
}
</script>

<style scoped>
.shangchuan-zhuti {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.shangchuan-caozuohang {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.wenjian-yueshu {
  font-size: 12px;
  color: #909399;
}

.danzheng-huizhi {
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px solid rgba(0, 122, 255, 0.2);
  background-color: rgba(0, 122, 255, 0.055);
}

.huizhi-dingbu {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.wenjian-mingcheng {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #1f2d3d;
}

.wenjian-daxiao {
  font-size: 12px;
  color: #909399;
}

.huizhi-caozuo {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.zhiwen-hang {
  margin-top: 6px;
  font-size: 12px;
  color: #303133;
  line-height: 1.5;
}

.zhiwen-biaoqian {
  color: #606266;
}

.xuanze-anniu {
  margin-left: 8px;
}
</style>
