<template>
  <div class="liuzhuanluru sy-yemian">
    <div class="sy-yemiantoubu">
      <h2 class="sy-yemianbiaoti">自贸港流转与单证存证录入台</h2>
    </div>

    <el-row :gutter="16" class="fenlanqu sy-jianju-shang">
      <el-col :xs="24" :lg="10" class="fenlanlie">
        <ShangpinJiandang
          :xuanzhong-suyuan-ma="dangqianShangpin?.suyuanMa || ''"
          @xuanzhong="chuliXuanzhongShangpin"
        />
      </el-col>

      <el-col :xs="24" :lg="14" class="fenlanlie">
        <DanzhengShangchuan
          :bangding-danzheng="bangdingDanzheng"
          @shangchuan-chenggong="chuliDanzhengJiuxu"
          @qingchu-danzheng="chuliQingchuDanzheng"
        />

        <LiuzhuanShanglian
          :dangqian-shangpin="dangqianShangpin"
          :bangding-danzheng="bangdingDanzheng"
          class="sy-jianju-shang"
          @shanglian-chenggong="chuliShanglianChenggong"
        />
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import ShangpinJiandang from '../components/luru/ShangpinJiandang.vue';
import DanzhengShangchuan from '../components/luru/DanzhengShangchuan.vue';
import LiuzhuanShanglian from '../components/luru/LiuzhuanShanglian.vue';

const dangqianShangpin = ref(null);
const bangdingDanzheng = ref(null);

// 左侧商品建档或点选行后同步更新当前选中商品
function chuliXuanzhongShangpin(shangpin) {
  dangqianShangpin.value = shangpin;
}

// 单证上传或历史选用完成后绑定到右侧流转事件表单
function chuliDanzhengJiuxu(danzheng) {
  bangdingDanzheng.value = danzheng;
}

// 手动解除当前单证绑定
function chuliQingchuDanzheng() {
  bangdingDanzheng.value = null;
}

// 接收签名出块成功通知，记录联调关键日志
function chuliShanglianChenggong(jieguo) {
  console.log(
    '+++++++++++',
    '流转存证录入完成，最新区块高度:',
    jieguo?.qukuai?.index,
    '溯源码:',
    jieguo?.qukuai?.data?.suyuanMa
  );
}
</script>

<style scoped>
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
