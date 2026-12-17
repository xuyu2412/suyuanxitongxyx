const { juesePeizhi } = require('../peizhi/juesePeizhi.js');

/**
 * 公共能力：向指定区块链节点发送 HTTP 请求（使用 Node 原生 fetch）
 */
async function syQingqiuJiedian(jiedianDizhi, lujing, qingqiuPeizhi = {}) {
    const mubiaoUrl = `${jiedianDizhi}${lujing}`;
    const fangfa = qingqiuPeizhi.method || 'GET';

    const fetchPeizhi = {
        method: fangfa,
        headers: {
            'Content-Type': 'application/json',
            ...(qingqiuPeizhi.headers || {})
        },
        signal: AbortSignal.timeout(5000)
    };

    if (qingqiuPeizhi.body !== undefined) {
        fetchPeizhi.body = JSON.stringify(qingqiuPeizhi.body);
    }

    const xiangying = await fetch(mubiaoUrl, fetchPeizhi);
    const yuanshiWenben = await xiangying.text();

    let shuju = null;
    if (yuanshiWenben) {
        try {
            shuju = JSON.parse(yuanshiWenben);
        } catch (err) {
            shuju = { error: yuanshiWenben };
        }
    }

    if (!xiangying.ok) {
        throw new Error(shuju?.error || `链节点请求失败（状态码 ${xiangying.status}）`);
    }

    return shuju;
}

/**
 * 公共能力：从多节点中优先获取整链校验通过的健康区块链（单节点异常时自动降级到其他合法节点）
 */
async function syHuoquJiankangQukuailian() {
    const chaxunShunxu = [juesePeizhi.haiguan, juesePeizhi.wuliu, juesePeizhi.gongyingshang];
    let doudiJieguo = null;

    for (let i = 0; i < chaxunShunxu.length; i++) {
        const peizhi = chaxunShunxu[i];
        try {
            const [qukuaiLiebiao, jiaoyan] = await Promise.all([
                syQingqiuJiedian(peizhi.apiDizhi, '/blocks'),
                syQingqiuJiedian(peizhi.apiDizhi, '/validate')
            ]);

            const dangqianJieguo = {
                laiyuanJiedian: peizhi.juese,
                laiyuanMingcheng: peizhi.mingcheng,
                lianYouxiao: Boolean(jiaoyan.valid),
                jiaoyanYuanyin: jiaoyan.reason || '',
                invalidIndex: jiaoyan.invalidIndex ?? -1,
                qukuaiLiebiao
            };

            // 优先采用整链校验通过的健康节点
            if (dangqianJieguo.lianYouxiao) {
                return dangqianJieguo;
            }

            if (!doudiJieguo) {
                doudiJieguo = dangqianJieguo;
            }
            console.log('----------', `节点 ${peizhi.juese} 校验异常，继续尝试其他健康节点`);
        } catch (err) {
            console.log('----------', `节点 ${peizhi.juese} 读取失败，尝试下一节点:`, err.message);
        }
    }

    if (doudiJieguo) {
        return doudiJieguo;
    }

    throw new Error('所有区块链节点均不可用，请确认节点终端已启动');
}

module.exports = {
    syQingqiuJiedian,
    syHuoquJiankangQukuailian
};
