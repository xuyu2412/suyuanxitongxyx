<template>
  <el-card shadow="never" class="suyuanshijianzhou sy-kapian sy-kapian-man">
    <template #header>
      <div class="sy-mokuaitoubu">
        <span class="sy-mokuaibiaoti">跨境全链路溯源时间轴</span>
        <span
          v-if="chaxunJieguo"
          :class="[
            'liantishiwenzi',
            'sy-shuzidenkuan',
            chaxunJieguo.lianZhuangtai?.lianYouxiao ? 'zhuangtai-zhengchang' : 'zhuangtai-yichang',
          ]"
        >
          {{ chaxunJieguo.lianZhuangtai?.lianYouxiao ? '整链已校验' : '账本异常' }}
          · {{ chaxunJieguo.lianZhuangtai?.laiyuanMingcheng || '区块链节点' }}
          （{{ chaxunJieguo.lianZhuangtai?.zongQukuaiShu || 0 }} 块）
        </span>
      </div>
    </template>

    <transition name="sy-danru" mode="out-in">
      <div v-if="jiazaiZhong" key="jiazai" class="jiazaizhanwei">
        <el-skeleton :rows="6" animated />
      </div>

      <el-alert
        v-else-if="chaxunCuowu"
        key="cuowu"
        :title="chaxunCuowu"
        type="error"
        show-icon
        :closable="false"
      />

      <el-empty
        v-else-if="!chaxunJieguo"
        key="kongbai"
        description="请输入或点选上方溯源码查看全链路信息"
      />

      <div v-else key="jieguo" class="jieguozhuti">
      <!-- 仅在底层账本存在风险时弹出告警条 -->
      <el-alert
        v-if="!chaxunJieguo.lianZhuangtai?.lianYouxiao"
        :title="lianYichangWenben"
        type="error"
        show-icon
        :closable="false"
        class="sy-jianju-xia"
      />

      <!-- 扫码直达链接与快速导入验真栏 -->
      <div class="saomalianjiequ sy-jianju-xia">
        <div class="lianjie-zuo">
          <span class="lianjie-biaoqian">扫码直达：</span>
          <span class="sy-dengkuan lianjie-dizhi">{{ saomaZhidaLianjie }}</span>
        </div>
        <div class="lianjie-caozuo">
          <el-button size="small" @click="fuzhiLianjie">复制链接</el-button>
          <el-button type="primary" plain size="small" @click="daoruHeyanSuyuanMa">
            带此码去验真
          </el-button>
        </div>
      </div>

      <!-- 商品基础档案 -->
      <el-descriptions :column="2" border size="small" class="sy-jianju-xia">
        <el-descriptions-item label="溯源码">
          <span class="sy-dengkuan suyuanma-zhaiyao">{{ chaxunJieguo.suyuanMa }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="商品名称">
          <strong>{{ chaxunJieguo.shangpinXinxi?.shangpinMingcheng || '-' }}</strong>
        </el-descriptions-item>
        <el-descriptions-item label="商品编码">
          {{ chaxunJieguo.shangpinXinxi?.shangpinBianma || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="原产地">
          {{ chaxunJieguo.shangpinXinxi?.yuanchandi || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="包装规格">
          {{ chaxunJieguo.shangpinXinxi?.guige || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="生产批次号">
          <span class="sy-dengkuan">{{ chaxunJieguo.shangpinXinxi?.piciHao || '-' }}</span>
        </el-descriptions-item>
      </el-descriptions>

      <!-- 三项关键汇总指标 -->
      <div class="tongjiwangge sy-jianju-xia">
        <div class="tongjige">
          <span class="tongji-shuzi sy-shuzidenkuan">{{ chaxunJieguo.tongji?.zongJiluShu || 0 }}</span>
          <span class="tongji-biaoqian">流转记录</span>
        </div>
        <div class="tongjige">
          <span class="tongji-shuzi tongji-chenggong sy-shuzidenkuan">{{ chaxunJieguo.tongji?.yiQianmingShu || 0 }}</span>
          <span class="tongji-biaoqian">Ed25519 验真通过</span>
        </div>
        <div class="tongjige">
          <span class="tongji-shuzi sy-shuzidenkuan">{{ chaxunJieguo.tongji?.danzhengShu || 0 }}</span>
          <span class="tongji-biaoqian">含存证单证</span>
        </div>
      </div>

      <!-- 流转事件时间轴 -->
      <el-empty
        v-if="!chaxunJieguo.shijianzhou || chaxunJieguo.shijianzhou.length === 0"
        description="该商品已完成建档，暂未有流转环节上链记录"
      />

      <el-timeline v-else class="shijianzhoulie">
        <el-timeline-item
          v-for="xiang in chaxunJieguo.shijianzhou"
          :key="`${xiang.qukuaiSuoyin}-${xiang.shijianBianhao}`"
          placement="top"
          :timestamp="`${syGeshihuaShijian(xiang.shijianchuo)} · 区块 #${xiang.qukuaiSuoyin}`"
          :type="huoquJiedianLeixing(xiang)"
        >
          <el-card shadow="hover" class="jiedian-kapian">
            <div class="kapian-dingbu">
              <div class="huanjie-biaoti">
                <strong>{{ xiang.huanjieMingcheng }}</strong>
                <span class="juese-fushuoming">
                  {{ xiang.jueseMingcheng || xiang.caozuoJuese }}
                </span>
              </div>
              <el-tag
                v-if="xiang.youQianming && xiang.qianmingYouxiao === true"
                type="success"
                effect="dark"
                size="small"
              >
                Ed25519 签名验真通过
              </el-tag>
              <el-tag
                v-else-if="xiang.youQianming && xiang.qianmingYouxiao === false"
                type="danger"
                effect="dark"
                size="small"
              >
                签名验真异常
              </el-tag>
              <span v-else class="jiuqukuai-biao">历史无签名</span>
            </div>

            <div class="jiedian-xiangqing">
              <div>
                <span class="xiangqing-biaoqian">操作地点：</span>
                <span>{{ xiang.didian || '-' }}</span>
              </div>
              <div v-if="xiang.beizhu">
                <span class="xiangqing-biaoqian">业务备注：</span>
                <span>{{ xiang.beizhu }}</span>
              </div>
              <div>
                <span class="xiangqing-biaoqian">区块哈希：</span>
                <span class="sy-dengkuan" :title="xiang.qukuaiHash">
                  {{ syDuanHaxi(xiang.qukuaiHash) }}
                </span>
              </div>
              <div v-if="xiang.youQianming && xiang.qianmingYouxiao === false" class="qianming-yichangtishi" role="alert">
                异常原因：{{ xiang.qianmingShuoming }}
              </div>
            </div>

            <!-- 附带电子单证存证信息及原件下载测试入口 -->
            <div v-if="xiang.danzhengHash" class="danzheng-cunzhengkuai">
              <div class="danzheng-hangtou">
                <strong class="danzheng-ming">{{ xiang.danzhengMingcheng || '已存证单证' }}</strong>
                <el-link
                  v-if="chazhaoDanzhengBianhao(xiang.danzhengHash)"
                  type="primary"
                  :href="pinjieXiazaiDizhi(chazhaoDanzhengBianhao(xiang.danzhengHash))"
                  target="_blank"
                  underline="never"
                >
                  下载链下原件
                </el-link>
              </div>
              <div class="danzheng-zhiwen sy-dengkuan">
                SHA-256: {{ xiang.danzhengHash }}
              </div>
            </div>
          </el-card>
        </el-timeline-item>
      </el-timeline>
    </div>
    </transition>
  </el-card>
</template>

<script setup>
import { computed } from 'vue';
import { ElMessage } from 'element-plus';
import { pinjieXiazaiDizhi } from '../../api/danzhengApi.js';
import { syDuanHaxi, syGeshihuaShijian } from '../../gongju/syGeshihua.js';

const props = defineProps({
  chaxunJieguo: {
    type: Object,
    default: null,
  },
  chaxunCuowu: {
    type: String,
    default: '',
  },
  jiazaiZhong: {
    type: Boolean,
    default: false,
  },
  danzhengLiebiao: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['daoru-heyan']);

const lianYichangWenben = computed(() => {
  const zhuangtai = props.chaxunJieguo?.lianZhuangtai;
  if (!zhuangtai) {
    return '';
  }
  return `警告：节点「${zhuangtai.laiyuanMingcheng}」账本校验异常（${zhuangtai.jiaoyanYuanyin || '校验失败'}）`;
});

const saomaZhidaLianjie = computed(() => {
  if (!props.chaxunJieguo?.suyuanMa) {
    return '';
  }
  const jichuDizhi = typeof window !== 'undefined' ? window.location.origin : '';
  return `${jichuDizhi}/chaxun?suyuanMa=${encodeURIComponent(props.chaxunJieguo.suyuanMa)}`;
});

// 按签名验证结果决定时间轴节点颜色类型
function huoquJiedianLeixing(xiang) {
  if (xiang.youQianming && xiang.qianmingYouxiao === true) {
    return 'success';
  }
  if (xiang.youQianming && xiang.qianmingYouxiao === false) {
    return 'danger';
  }
  return 'info';
}

// 用链上单证哈希反查链下元数据，匹配到即提供原件下载按钮
function chazhaoDanzhengBianhao(danzhengHash) {
  if (!danzhengHash || !Array.isArray(props.danzhengLiebiao)) {
    return '';
  }
  const pipeiXiang = props.danzhengLiebiao.find((xiang) => xiang.danzhengHash === danzhengHash);
  return pipeiXiang?.danzhengBianhao || '';
}

// 复制模拟扫码链接
async function fuzhiLianjie() {
  if (!saomaZhidaLianjie.value) {
    return;
  }
  try {
    await navigator.clipboard.writeText(saomaZhidaLianjie.value);
    ElMessage.success('已复制扫码溯源直达链接');
  } catch (err) {
    ElMessage.info(`请手动复制链接：${saomaZhidaLianjie.value}`);
  }
}

function daoruHeyanSuyuanMa() {
  if (props.chaxunJieguo?.suyuanMa) {
    emit('daoru-heyan', props.chaxunJieguo.suyuanMa);
  }
}
</script>

<style scoped>
.liantishiwenzi {
  font-size: 12px;
}

.zhuangtai-zhengchang {
  color: #1f8f34;
}

.zhuangtai-yichang {
  color: #d92d20;
  font-weight: 600;
}

.jiazaizhanwei {
  padding: 12px 4px;
  flex: 1;
}

.suyuanshijianzhou :deep(.el-empty) {
  flex: 1;
}

.jieguozhuti {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.saomalianjiequ {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background-color: rgba(242, 244, 248, 0.78);
  border: 1px solid rgba(60, 60, 67, 0.08);
}

.lianjie-zuo {
  font-size: 12px;
  color: var(--sy-zhuzi);
  flex: 1;
  min-width: 200px;
}

.lianjie-biaoqian {
  color: var(--sy-cizi);
}

.lianjie-dizhi {
  color: #007aff;
}

.lianjie-caozuo {
  display: flex;
  gap: 8px;
}

.suyuanma-zhaiyao {
  font-weight: 600;
  color: #007aff;
}

.tongjiwangge {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.tongjige {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px;
  border-radius: 10px;
  background-color: rgba(242, 244, 248, 0.78);
  border: 1px solid rgba(60, 60, 67, 0.06);
  transition: transform 0.22s var(--sy-tanxing-quxian);
}

.tongjige:hover {
  transform: translateY(-1px);
}

.tongji-shuzi {
  font-size: 19px;
  font-weight: 700;
  color: var(--sy-zhuzi);
}

.tongji-chenggong {
  color: #1f8f34;
}

.tongji-biaoqian {
  margin-top: 2px;
  font-size: 12px;
  color: var(--sy-cizi);
}

.shijianzhoulie {
  padding-left: 4px;
  margin-top: 8px;
}

.jiedian-kapian {
  border-radius: 12px;
  border: 1px solid rgba(60, 60, 67, 0.08);
  transition: transform 0.24s var(--sy-tanxing-quxian), box-shadow 0.24s var(--sy-tanxing-quxian);
}

.jiedian-kapian:hover {
  transform: translateY(-2px);
}

.kapian-dingbu {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.huanjie-biaoti {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: #1f2d3d;
}

.juese-fushuoming {
  font-size: 12px;
  color: #606266;
}

.jiuqukuai-biao {
  font-size: 12px;
  color: #909399;
}

.jiedian-xiangqing {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 13px;
  color: #303133;
}

.xiangqing-biaoqian {
  color: #606266;
}

.qianming-yichangtishi {
  margin-top: 4px;
  color: #f56c6c;
  font-size: 12px;
}

.danzheng-cunzhengkuai {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 4px;
  background-color: #f8fafc;
  border: 1px solid #e4e7ed;
}

.danzheng-hangtou {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
}

.danzheng-ming {
  color: #1f2d3d;
}

.danzheng-zhiwen {
  margin-top: 6px;
  font-size: 12px;
  color: #606266;
}
</style>
