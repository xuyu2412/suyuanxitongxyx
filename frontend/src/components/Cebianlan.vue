<template>
  <aside class="cebianlan">
    <!-- 顶部品牌标题区 -->
    <div class="dingbulogo">
      <img src="/pic2.png" alt="校徽Logo" class="logotupian" />
      <div class="logowenben">
        <div class="logobiaoti">自贸港跨境溯源链</div>
        <div class="logofubiaoti">区块链存证与多方协同台</div>
      </div>
    </div>

    <!-- 侧边菜单导航 -->
    <el-menu
      :default-active="dangqianLuyou"
      class="caidanzu"
      router
    >
      <el-menu-item index="/jiankong">
        <el-icon><Monitor /></el-icon>
        <span>联盟链节点监控</span>
      </el-menu-item>
      <el-menu-item index="/luru">
        <el-icon><EditPen /></el-icon>
        <span>跨境流转与存证</span>
      </el-menu-item>
      <el-menu-item index="/chaxun">
        <el-icon><Search /></el-icon>
        <span>扫码溯源与验真</span>
      </el-menu-item>
    </el-menu>

    <!-- 底部快捷刷新全网状态按钮 -->
    <div class="dibu-shuaxinqu">
      <el-button
        size="small"
        class="shuaxinquanwang-anniu"
        :icon="Refresh"
        :loading="shuaxinJiazaiZhong"
        @click="chuliDianjiShuaxin"
      >
        刷新全网状态
      </el-button>
    </div>

    <!-- 底部业务后端连接状态指示 -->
    <button
      type="button"
      class="dibuzhuangtai sy-cursor"
      title="点击重新检测后端连通性"
      :aria-label="`业务后端 4000 端口状态：${houduanZaixian ? '已连接' : '未连接'}，点击重新检测`"
      @click="jianceHouduan"
    >
      <span
        :class="[
          'zhuangtaidian',
          houduanZaixian ? 'zaixian sy-maichong-lu' : 'lixian sy-maichong-hong',
        ]"
        aria-hidden="true"
      ></span>
      <span>业务后端 (4000): {{ houduanZaixian ? '已连接' : '未连接' }}</span>
    </button>
  </aside>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Refresh } from '@element-plus/icons-vue';
import { jianchaHouduanJiankang } from '../api/syQingqiu.js';
import { huoquJiedianZhuangtai } from '../api/jiedianApi.js';
import {
  syQuanwangShuaxinZhong,
  syChufaQuanwangShuaxin,
} from '../gongju/syShuaxinTongzhi.js';

const route = useRoute();
const houduanZaixian = ref(false);
const dangqianShuaxinZhong = ref(false);

// 当前激活菜单路径
const dangqianLuyou = computed(() => route.path);

const shuaxinJiazaiZhong = computed(() => {
  return syQuanwangShuaxinZhong.value || dangqianShuaxinZhong.value;
});

// 检测业务后端 4000 端口是否健康在线
async function jianceHouduan() {
  try {
    const jieguo = await jianchaHouduanJiankang();
    houduanZaixian.value = jieguo?.zhuangtai === 'ok';
    console.log('+++++++++++', '业务后端连通性检测通过');
  } catch (err) {
    houduanZaixian.value = false;
  }
}

// 刷新业务后端与全网节点状态（在监控页联动页面刷新，其他页则巡检提示）
async function chuliDianjiShuaxin() {
  dangqianShuaxinZhong.value = true;
  try {
    await jianceHouduan();
    if (route.path === '/jiankong') {
      syChufaQuanwangShuaxin();
      return;
    }

    const jieguo = await huoquJiedianZhuangtai();
    const zaixianShu = (jieguo.jiedianLiebiao || []).filter((xiang) => xiang.zaixian).length;
    if (jieguo.quanwangYizhi && zaixianShu === 3) {
      ElMessage.success('全网 3/3 节点在线 · 账本一致通过');
    } else {
      ElMessage.warning(`当前 ${zaixianShu}/3 节点在线，存在离线或账本校验异常`);
    }
  } catch (err) {
    ElMessage.error(err.message || '刷新全网状态失败，请确认业务后端 4000 端口已启动');
  } finally {
    dangqianShuaxinZhong.value = false;
  }
}

onMounted(() => {
  jianceHouduan();
});
</script>

<style scoped>
.cebianlan {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: transparent;
  color: #ffffff;
}

.dingbulogo {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 16px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.logotupian {
  width: 34px;
  height: 40px;
  object-fit: contain;
  flex-shrink: 0;
}

.logowenben {
  min-width: 0;
}

.logobiaoti {
  font-size: 15px;
  line-height: 1.3;
  font-weight: 600;
  color: #ffffff;
  white-space: nowrap;
}

.logofubiaoti {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.3;
  color: #9cb2c9;
  white-space: nowrap;
}

.caidanzu {
  flex: 1;
  padding: 10px;
  border-right: none;
  background-color: transparent;
}

.caidanzu :deep(.el-menu-item) {
  height: 40px;
  line-height: 40px;
  margin-bottom: 4px;
  padding: 0 12px !important;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 500;
  color: #bfcbd9;
  background-color: transparent;
  transition: background-color 0.18s ease, color 0.18s ease, transform 0.15s var(--sy-tanxing-quxian);
}

.caidanzu :deep(.el-menu-item:hover) {
  background-color: rgba(255, 255, 255, 0.07);
  color: #ffffff;
}

.caidanzu :deep(.el-menu-item:active) {
  transform: scale(0.98);
}

.caidanzu :deep(.el-menu-item.is-active) {
  background-color: rgba(0, 122, 255, 0.24);
  color: #7cc0ff;
  font-weight: 600;
}

.caidanzu :deep(.el-menu-item .el-icon) {
  font-size: 16px;
}

.dibu-shuaxinqu {
  padding: 10px 14px 12px;
}

.shuaxinquanwang-anniu.el-button {
  width: 100%;
  height: 34px;
  border-radius: 8px;
  background-color: rgba(0, 122, 255, 0.16);
  border: 1px solid rgba(64, 158, 255, 0.45);
  color: #d8ecff;
  font-weight: 500;
}

.shuaxinquanwang-anniu.el-button:hover,
.shuaxinquanwang-anniu.el-button:focus-visible,
.shuaxinquanwang-anniu.el-button:active {
  background-color: rgba(0, 122, 255, 0.3);
  border-color: #409cff;
  color: #ffffff;
}

.dibuzhuangtai {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 16px;
  border: none;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
  font-family: inherit;
  font-size: 12px;
  color: #cbd5e1;
  text-align: left;
  transition: background-color 0.18s ease, color 0.18s ease;
}

.dibuzhuangtai:hover,
.dibuzhuangtai:focus-visible {
  background-color: rgba(255, 255, 255, 0.06);
  color: #ffffff;
  outline: none;
}

.zhuangtaidian {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

.zhuangtaidian.zaixian {
  background-color: #28cd41;
}

.zhuangtaidian.lixian {
  background-color: #ff3b30;
}
</style>
