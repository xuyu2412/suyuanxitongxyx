/**
 * 统一解析响应内容并处理接口错误
 */
async function jiexiXiangying(xiangying, qingqiuLujing) {
  const yuanshiWenben = await xiangying.text();
  let shuju = null;

  if (yuanshiWenben) {
    try {
      shuju = JSON.parse(yuanshiWenben);
    } catch (err) {
      shuju = { cuowu: yuanshiWenben };
    }
  }

  if (!xiangying.ok) {
    const cuowuXiaoxi = shuju?.cuowu || shuju?.error || `请求失败（状态码 ${xiangying.status}）`;
    console.log('=-=-=-=-=-=', `接口异常 [${qingqiuLujing}]:`, cuowuXiaoxi);
    throw new Error(cuowuXiaoxi);
  }

  return shuju;
}

/**
 * 公共能力：发送 JSON 请求到业务后端（走 Vite /api 代理）
 */
export async function syQingqiuJson(qingqiuLujing, peizhi = {}) {
  const fangfa = peizhi.method || 'GET';
  const fetchPeizhi = {
    method: fangfa,
    headers: {
      'Content-Type': 'application/json',
      ...(peizhi.headers || {}),
    },
  };

  if (peizhi.body !== undefined) {
    fetchPeizhi.body = JSON.stringify(peizhi.body);
  }

  const xiangying = await fetch(qingqiuLujing, fetchPeizhi);
  return jiexiXiangying(xiangying, qingqiuLujing);
}

/**
 * 公共能力：上传文件 FormData 到业务后端（不手动设 Content-Type）
 */
export async function syShangchuanWenjian(qingqiuLujing, biaodanShuju) {
  const xiangying = await fetch(qingqiuLujing, {
    method: 'POST',
    body: biaodanShuju,
  });
  return jiexiXiangying(xiangying, qingqiuLujing);
}

/**
 * 检查业务后端服务是否在线
 */
export async function jianchaHouduanJiankang() {
  return syQingqiuJson('/api/jiankang');
}
