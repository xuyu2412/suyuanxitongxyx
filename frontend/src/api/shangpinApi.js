import { syQingqiuJson } from './syQingqiu.js';

// 查询跨境商品批次档案（支持传入 suyuanMa 关键词筛选）
export async function huoquShangpinLiebiao(suyuanMa = '') {
  const chaxunCan = suyuanMa.trim() ? `?suyuanMa=${encodeURIComponent(suyuanMa.trim())}` : '';
  const jieguo = await syQingqiuJson(`/api/shangpin${chaxunCan}`);
  console.log('+++++++++++', '商品档案加载完成，条数:', jieguo.shuju?.length || 0);
  return jieguo;
}

// 登记新的跨境商品批次档案
export async function chuangjianShangpinDangan(biaodanShuju) {
  const jieguo = await syQingqiuJson('/api/shangpin', {
    method: 'POST',
    body: biaodanShuju,
  });
  console.log('+-+-+-+-+-+-+-+-+', '新增跨境商品建档:', jieguo.shuju?.suyuanMa);
  return jieguo;
}
