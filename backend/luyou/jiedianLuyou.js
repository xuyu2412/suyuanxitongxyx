const express = require('express');
const { juesePeizhi } = require('../peizhi/juesePeizhi.js');
const { syQingqiuJiedian, syHuoquJiankangQukuailian } = require('../gongju/qukuailianKehu.js');

/**
 * 创建区块链节点巡检与账本读取路由
 */
function chuangjianJiedianLuyou() {
    const luyou = express.Router();

    // 并发巡检 3 个自贸港节点的在线状态、块高、篡改定位详情与全网哈希一致性
    luyou.get('/zhuangtai', async (req, res) => {
        const jueseLiebiao = Object.values(juesePeizhi);

        const chaxunRenwu = jueseLiebiao.map(async (peizhi) => {
            try {
                const [xinxi, jiaoyan] = await Promise.all([
                    syQingqiuJiedian(peizhi.apiDizhi, '/nodeinfo'),
                    syQingqiuJiedian(peizhi.apiDizhi, '/validate')
                ]);
                return {
                    juese: peizhi.juese,
                    mingcheng: peizhi.mingcheng,
                    apiDizhi: peizhi.apiDizhi,
                    zaixian: true,
                    ...xinxi,
                    valid: jiaoyan.valid,
                    invalidIndex: jiaoyan.invalidIndex,
                    jiaoyanYuanyin: jiaoyan.reason
                };
            } catch (err) {
                return {
                    juese: peizhi.juese,
                    mingcheng: peizhi.mingcheng,
                    apiDizhi: peizhi.apiDizhi,
                    zaixian: false,
                    valid: false,
                    invalidIndex: -1,
                    jiaoyanYuanyin: '节点离线，无法校验',
                    cuowu: err.message
                };
            }
        });

        const jiedianLiebiao = await Promise.all(chaxunRenwu);

        // 统计在线节点且判断最新区块哈希是否全网一致
        const zaixianJiedian = jiedianLiebiao.filter((xiang) => xiang.zaixian);
        const haxiJihe = new Set(zaixianJiedian.map((xiang) => xiang.latestHash));
        const quanwangYizhi =
            zaixianJiedian.length > 0 &&
            haxiJihe.size === 1 &&
            zaixianJiedian.every((xiang) => xiang.valid);

        console.log('*-*-*-*------****-----', `巡检 3 个港口节点完成，在线数: ${zaixianJiedian.length}，全网一致: ${quanwangYizhi}`);
        res.send({
            quanwangYizhi,
            jiedianLiebiao
        });
    });

    // 前端一键触发指定角色节点向邻居发起同步恢复 (/sync)
    luyou.post('/tongbu/:juese', async (req, res) => {
        const juese = (req.params.juese || '').trim();
        const peizhi = juesePeizhi[juese];

        if (!peizhi) {
            res.status(400).send({ cuowu: `未知的节点角色: ${juese}` });
            return;
        }

        try {
            const jieguo = await syQingqiuJiedian(peizhi.apiDizhi, '/sync', { method: 'POST' });
            console.log('+++++++++++', `已触发节点 [${juese}] 同步恢复:`, jieguo.message);
            res.send({
                xiaoxi: jieguo.message || '已触发同步请求',
                juese: peizhi.juese,
                mingcheng: peizhi.mingcheng,
                apiDizhi: peizhi.apiDizhi
            });
        } catch (err) {
            console.log('=-=-=-=-=-=', `触发节点 [${juese}] 同步失败:`, err.message);
            res.status(502).send({ cuowu: `触发节点 ${peizhi.mingcheng}(${juese}) 同步失败: ${err.message}` });
        }
    });

    // 从任意健康节点读取完整区块链账本（优先选择整链校验通过的节点）
    luyou.get('/qukuai', async (req, res) => {
        try {
            const lianShuju = await syHuoquJiankangQukuailian();
            res.send({
                laiyuanJiedian: lianShuju.laiyuanJiedian,
                laiyuanMingcheng: lianShuju.laiyuanMingcheng,
                lianYouxiao: lianShuju.lianYouxiao,
                qukuaiLiebiao: lianShuju.qukuaiLiebiao
            });
        } catch (err) {
            res.status(503).send({ cuowu: err.message });
        }
    });

    return luyou;
}

module.exports = {
    chuangjianJiedianLuyou
};
