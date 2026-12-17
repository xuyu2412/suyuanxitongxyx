import { syQingqiuJson, syShangchuanWenjian } from './syQingqiu.js';

// 查询链下已存证的单证列表
export async function huoquDanzhengLiebiao() {
  return syQingqiuJson('/api/danzheng');
}

// 上传电子单证原件，生成 SHA-256 指纹并保存至链下 uploads/
export async function shangchuanDanzhengWenjian(wenjian) {
  const biaodan = new FormData();
  biaodan.append('wenjian', wenjian);
  const jieguo = await syShangchuanWenjian('/api/danzheng/shangchuan', biaodan);
  console.log('+++++++++++', '单证存证上传成功，SHA-256:', jieguo.shuju?.danzhengHash);
  return jieguo;
}

// 拼接单证原件下载链接（通过 Vite /api 代理访问）
export function pinjieXiazaiDizhi(danzhengBianhao) {
  return `/api/danzheng/xiazai/${encodeURIComponent(danzhengBianhao)}`;
}

// 第六节预留：上传原件与链上指纹对比验真
export async function heyanDanzhengWenjian(wenjian, suyuanMa = '') {
  const biaodan = new FormData();
  if (suyuanMa.trim()) {
    biaodan.append('suyuanMa', suyuanMa.trim());
  }
  biaodan.append('wenjian', wenjian);
  return syShangchuanWenjian('/api/danzheng/heyan', biaodan);
}
