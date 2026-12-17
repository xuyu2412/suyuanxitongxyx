const express = require('express');
const path = require('path');
const { syDuquJson, syBaocunJson } = require('../gongju/bendiShuju.js');
const { syHuoquJiankangQukuailian } = require('../gongju/qukuailianKehu.js');

const shangpinWenjian = path.join(__dirname, '..', 'data', 'shangpin.json');

/**
 * 从在线区块链节点收集已上链的历史溯源码集合（链节点离线时自动降级返回空集合）
 */
async function huoquLianshangYiyongSuyuanMa() {
    const lianshangMaJihe = new Set();

    try {
        const lianShuju = await syHuoquJiankangQukuailian();
        const qukuaiLiebiao = lianShuju.qukuaiLiebiao || [];
        for (let i = 0; i < qukuaiLiebiao.length; i++) {
            const suyuanMa = qukuaiLiebiao[i]?.data?.suyuanMa;
            if (typeof suyuanMa === 'string' && suyuanMa.trim()) {
                lianshangMaJihe.add(suyuanMa.trim());
            }
        }
        console.log('*-*-*-*-*-*-*', '商品排号已扫描链上历史溯源码数量:', lianshangMaJihe.size);
    } catch (err) {
        console.log('----------', '链节点暂不可用，商品排号退回仅按链下档案查重:', err.message);
    }

    return lianshangMaJihe;
}

/**
 * 生成不重复的跨境商品溯源码，例如 FTP-2026-0001
 * （同时避开链下档案与链上历史区块中已使用的溯源码）
 */
function shengchengSuyuanMa(yiyongMaJihe) {
    const nianfen = new Date().getFullYear();
    let xuhao = 1;

    while (true) {
        const bianhaoWenben = String(xuhao).padStart(4, '0');
        const houxuanMa = `FTP-${nianfen}-${bianhaoWenben}`;
        if (!yiyongMaJihe.has(houxuanMa)) {
            return houxuanMa;
        }
        xuhao += 1;
    }
}

/**
 * 创建跨境商品批次档案路由
 */
function chuangjianShangpinLuyou() {
    const luyou = express.Router();

    // 查询跨境商品批次列表（支持按 suyuanMa 关键字筛选）
    luyou.get('/', (req, res) => {
        const shangpinLiebiao = syDuquJson(shangpinWenjian, []);
        const chaxunMa = (req.query.suyuanMa || '').trim();

        if (chaxunMa) {
            const guolvJieguo = shangpinLiebiao.filter((xiang) => xiang.suyuanMa.includes(chaxunMa));
            res.send({ shuju: guolvJieguo });
            return;
        }

        res.send({ shuju: shangpinLiebiao });
    });

    // 登记新的跨境商品批次档案
    luyou.post('/', async (req, res) => {
        const qingqiuTi = req.body || {};
        const shangpinBianma = (qingqiuTi.shangpinBianma || '').trim();
        const shangpinMingcheng = (qingqiuTi.shangpinMingcheng || '').trim();
        const yuanchandi = (qingqiuTi.yuanchandi || '').trim();
        const guige = (qingqiuTi.guige || '').trim();
        const piciHao = (qingqiuTi.piciHao || '').trim();
        const shoudongMa = (qingqiuTi.suyuanMa || '').trim();

        if (!shangpinBianma || !shangpinMingcheng) {
            res.status(400).send({ cuowu: 'shangpinBianma 和 shangpinMingcheng 为必填项' });
            return;
        }

        const shangpinLiebiao = syDuquJson(shangpinWenjian, []);
        const lianshangMaJihe = await huoquLianshangYiyongSuyuanMa();

        // 防止与链下已建档或链上历史溯源码冲突
        if (shoudongMa) {
            const lianxiaChongfu = shangpinLiebiao.some((xiang) => xiang.suyuanMa === shoudongMa);
            if (lianxiaChongfu) {
                res.status(400).send({ cuowu: `溯源码 ${shoudongMa} 已存在，请勿重复建档` });
                return;
            }
            if (lianshangMaJihe.has(shoudongMa)) {
                res.status(400).send({
                    cuowu: `溯源码 ${shoudongMa} 在区块链上已有历史记录，请更换新的溯源码或留空自动生成`
                });
                return;
            }
        }

        const yiyongMaJihe = new Set(lianshangMaJihe);
        for (let i = 0; i < shangpinLiebiao.length; i++) {
            if (shangpinLiebiao[i]?.suyuanMa) {
                yiyongMaJihe.add(shangpinLiebiao[i].suyuanMa);
            }
        }

        const zuizhongSuyuanMa = shoudongMa || shengchengSuyuanMa(yiyongMaJihe);

        const xinShangpin = {
            suyuanMa: zuizhongSuyuanMa,
            shangpinBianma,
            shangpinMingcheng,
            yuanchandi: yuanchandi || '澳大利亚',
            guige: guige || '标准包装',
            piciHao: piciHao || `BATCH-${Date.now()}`,
            chuangjianShijian: new Date().toISOString()
        };

        shangpinLiebiao.push(xinShangpin);
        syBaocunJson(shangpinWenjian, shangpinLiebiao);
        console.log('+++++++++++', '新增跨境商品档案:', xinShangpin.suyuanMa, xinShangpin.shangpinMingcheng);

        res.status(201).send({
            xiaoxi: '商品批次建档成功',
            shuju: xinShangpin
        });
    });

    return luyou;
}

module.exports = {
    chuangjianShangpinLuyou,
    shangpinWenjian
};
