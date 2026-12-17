<template>
  <el-card shadow="never" class="qukuailiulanqi sy-kapian sy-kapian-man">
    <template #header>
      <div class="sy-mokuaitoubu">
        <div class="toubu-zuo">
          <span class="sy-mokuaibiaoti">区块链账本</span>
          <span v-if="laiyuanMingcheng" class="laiyuanwenzi">
            数据源：{{ laiyuanMingcheng }} · {{ lianYouxiao ? '整链有效' : '账本异常' }}
          </span>
          <span class="kuaishutishi sy-shuzidenkuan">共 {{ qukuaiLiebiao.length }} 块</span>
        </div>

        <div class="toubu-you">
          <el-switch
            v-model="daoxuXianshi"
            active-text="最新在前"
            inactive-text="正序"
          />
        </div>
      </div>
    </template>

    <el-table
      v-loading="jiazaiZhong"
      :data="xianshiQukuaiLiebiao"
      border
      stripe
      row-key="index"
      class="sy-biaoge-man"
      empty-text="暂无区块数据，请确认链节点与业务后端已启动"
    >
      <!-- 展开行：查看完整载荷 JSON 与全长哈希 -->
      <el-table-column type="expand">
        <template #default="{ row }">
          <div class="zhankaiqu">
            <div class="haxiduibi">
              <div>
                <strong>本块哈希 (hash)：</strong>
                <span class="sy-dengkuan">{{ row.hash }}</span>
              </div>
              <div>
                <strong>前块哈希 (previousHash)：</strong>
                <span class="sy-dengkuan">{{ row.previousHash }}</span>
              </div>
            </div>
            <div class="zaihebiaoti">区块载荷原始数据 (data)：</div>
            <div class="zhongduan-he">
              <div class="zhongduan-toubu" aria-hidden="true">
                <span class="dian-hong"></span>
                <span class="dian-huang"></span>
                <span class="dian-lv"></span>
                <span class="zhongduan-biaoti">block-{{ row.index }}.json</span>
              </div>
              <pre class="zaihejson sy-dengkuan">{{ geshihuaJson(row.data) }}</pre>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="高度" width="90" align="center">
        <template #default="{ row }">
          <span class="gaodubiaoqian sy-shuzidenkuan">#{{ row.index }}</span>
        </template>
      </el-table-column>

      <el-table-column label="区块业务与可信标识" min-width="280">
        <template #default="{ row }">
          <div v-if="row.index === 0 || typeof row.data !== 'object' || !row.data" class="chuangshihang">
            <span class="zhutihang">创世区块</span>
            <span class="fuxinxi">{{ row.data }}</span>
          </div>
          <div v-else class="yewuzhaiyao">
            <div class="zhutihang">
              <strong class="huanjieming">{{ row.data.huanjieMingcheng || row.data.huanjie || '流转记录' }}</strong>
              <span v-if="row.data.suyuanMa" class="suyuanma-zhaiyao sy-dengkuan">
                {{ row.data.suyuanMa }}
              </span>
              <span v-if="row.data.caozuoJuese" class="jueseming">
                {{ huoquJueseMingcheng(row.data.caozuoJuese) }}
              </span>
            </div>
            <div class="kexinhang">
              <el-tag v-if="row.data.qianming" type="success" size="small">
                Ed25519 已签名
              </el-tag>
              <span v-else class="jiuqukuaiwenzi">历史无签名</span>
              <span v-if="row.data.danzhengHash" class="danzhengbiaoshi">
                · 含单证指纹
              </span>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="PoW Nonce" width="110" align="center">
        <template #default="{ row }">
          <span class="sy-dengkuan sy-shuzidenkuan">{{ row.nonce }}</span>
        </template>
      </el-table-column>

      <el-table-column label="出块时间" width="175">
        <template #default="{ row }">
          <span class="sy-shuzidenkuan">{{ syGeshihuaShijian(row.timestamp) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="区块哈希" min-width="190">
        <template #default="{ row }">
          <span class="sy-dengkuan" :title="row.hash">
            {{ syDuanHaxi(row.hash) }}
          </span>
        </template>
      </el-table-column>
    </el-table>
  </el-card>
</template>

<script setup>
import { computed, ref } from 'vue';
import { syDuanHaxi, syGeshihuaShijian } from '../../gongju/syGeshihua.js';
import { syHuoquJuesePeizhi } from '../../peizhi/jueseZidian.js';

const props = defineProps({
  qukuaiLiebiao: {
    type: Array,
    default: () => [],
  },
  laiyuanMingcheng: {
    type: String,
    default: '',
  },
  lianYouxiao: {
    type: Boolean,
    default: true,
  },
  jiazaiZhong: {
    type: Boolean,
    default: false,
  },
});

const daoxuXianshi = ref(true);

// 按开关决定展示顺序（不修改原数组）
const xianshiQukuaiLiebiao = computed(() => {
  const fuben = [...props.qukuaiLiebiao];
  return daoxuXianshi.value ? fuben.reverse() : fuben;
});

function huoquJueseMingcheng(jueseBiaoshi) {
  return syHuoquJuesePeizhi(jueseBiaoshi)?.mingcheng || jueseBiaoshi;
}

function geshihuaJson(shuju) {
  if (typeof shuju === 'string') {
    return shuju;
  }
  return JSON.stringify(shuju, null, 2);
}
</script>

<style scoped>
.toubu-zuo {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.laiyuanwenzi {
  font-size: 12px;
  color: #606266;
}

.kuaishutishi {
  font-size: 13px;
  color: #909399;
}

.gaodubiaoqian {
  font-weight: 600;
  color: #409eff;
}

.chuangshihang,
.zhutihang {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.huanjieming {
  color: #1f2d3d;
}

.suyuanma-zhaiyao {
  font-size: 12px;
  color: #409eff;
  font-weight: 600;
}

.jueseming,
.fuxinxi {
  font-size: 12px;
  color: #606266;
}

.kexinhang {
  margin-top: 5px;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}

.jiuqukuaiwenzi {
  color: #909399;
}

.danzhengbiaoshi {
  color: #b88230;
  font-weight: 500;
}

.zhankaiqu {
  padding: 14px 20px;
  background-color: rgba(242, 244, 248, 0.55);
}

.haxiduibi {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--sy-zhuzi);
  margin-bottom: 12px;
}

.zaihebiaoti {
  font-size: 12px;
  font-weight: 600;
  color: var(--sy-cizi);
  margin-bottom: 6px;
}

.zhongduan-he {
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.08);
  box-shadow: 0 8px 20px rgba(15, 23, 42, 0.14);
}

.zhongduan-toubu {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  background-color: #252b36;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}

.dian-hong,
.dian-huang,
.dian-lv {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
}

.dian-hong {
  background-color: #ff5f57;
}

.dian-huang {
  background-color: #febc2e;
}

.dian-lv {
  background-color: #28c840;
}

.zhongduan-biaoti {
  margin-left: 6px;
  font-size: 11px;
  color: #9aa4b2;
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.zaihejson {
  margin: 0;
  padding: 12px 14px;
  background-color: #1c212b;
  color: #e5e9f0;
  font-size: 12px;
  line-height: 1.55;
  overflow-x: auto;
}
</style>
