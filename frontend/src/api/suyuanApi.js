import { syQingqiuJson } from './syQingqiu.js';

// 提交角色流转事件（由后端自动 Ed25519 签名并路由到对应链节点出块）
export async function tijiaoSuyuanShijian(shijianShuju) {
  const jieguo = await syQingqiuJson('/api/suyuan/shijian', {
    method: 'POST',
    body: shijianShuju,
  });
  console.log('*-*-*-*------****-----', '流转事件上链成功，区块高度:', jieguo.qukuai?.index);
  return jieguo;
}

// 第六节预留：根据溯源码聚合查询全链跨境时间轴
export async function chaxunSuyuanShijianzhou(suyuanMa) {
  return syQingqiuJson(`/api/suyuan/${encodeURIComponent(suyuanMa.trim())}`);
}
