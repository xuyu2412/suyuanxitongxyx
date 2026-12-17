const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { syDuquJson, syBaocunJson } = require('../gongju/bendiShuju.js');
const { syJisuanWenjianHash } = require('../gongju/qianmingGongju.js');
const { syHuoquJiankangQukuailian } = require('../gongju/qukuailianKehu.js');

const shangchuanMulu = path.join(__dirname, '..', 'uploads');
const danzhengWenjian = path.join(__dirname, '..', 'data', 'danzheng.json');

// 限制单证最大 10MB，先读入内存便于直接计算 SHA-256 指纹
const shangchuanZhongjianjian = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }
});

/**
 * 兼容部分客户端上传中文文件名时的编码问题
 */
function huanyuanWenjianming(yuanshiMingcheng) {
    if (!yuanshiMingcheng) {
        return 'weimingming_danzheng.bin';
    }
    try {
        if (/[\u4e00-\u9fa5]/.test(yuanshiMingcheng)) {
            return yuanshiMingcheng;
        }
        return Buffer.from(yuanshiMingcheng, 'latin1').toString('utf8');
    } catch (err) {
        return yuanshiMingcheng;
    }
}

/**
 * 生成安全的磁盘存储文件名，移除非法路径字符
 */
function shengchengCunchuMingcheng(wenjianMingcheng) {
    const jinghuaMing = path.basename(wenjianMingcheng).replace(/[<>:"/\\|?*]/g, '_');
    return `${Date.now()}-${jinghuaMing}`;
}

/**
 * 创建电子单证存证路由（链下存原件 + 提取 SHA-256 指纹供上链）
 */
function chuangjianDanzhengLuyou() {
    const luyou = express.Router();

    // 查询链下已存证的电子单证元信息列表
    luyou.get('/', (req, res) => {
        const danzhengLiebiao = syDuquJson(danzhengWenjian, []);
        res.send({ shuju: danzhengLiebiao });
    });

    // 上传电子单证原件：保存原件至 uploads/ 并返回 SHA-256 指纹
    luyou.post('/shangchuan', shangchuanZhongjianjian.single('wenjian'), (req, res) => {
        if (!req.file || !req.file.buffer || req.file.size === 0) {
            res.status(400).send({ cuowu: '请通过表单字段 wenjian 上传非空的单证文件' });
            return;
        }

        // 1. 计算原件 SHA-256 指纹
        const danzhengHash = syJisuanWenjianHash(req.file.buffer);
        const danzhengMingcheng = huanyuanWenjianming(req.file.originalname);
        const cunchuWenjianming = shengchengCunchuMingcheng(danzhengMingcheng);

        // 2. 将原件落盘保存到 backend/uploads/
        if (!fs.existsSync(shangchuanMulu)) {
            fs.mkdirSync(shangchuanMulu, { recursive: true });
        }
        const wanzhengLujing = path.join(shangchuanMulu, cunchuWenjianming);
        fs.writeFileSync(wanzhengLujing, req.file.buffer);

        // 3. 记录链下单证元数据
        const danzhengLiebiao = syDuquJson(danzhengWenjian, []);
        const xinDanzheng = {
            danzhengBianhao: `DOC-${Date.now()}`,
            danzhengMingcheng,
            danzhengHash,
            wenjianDaxiao: req.file.size,
            wenjianLeixing: req.file.mimetype || 'application/octet-stream',
            cunchuWenjianming,
            shangchuanShijian: new Date().toISOString()
        };

        danzhengLiebiao.push(xinDanzheng);
        syBaocunJson(danzhengWenjian, danzhengLiebiao);
        console.log('+++++++++++', '电子单证存证成功:', danzhengMingcheng, 'SHA-256:', danzhengHash);

        res.status(201).send({
            xiaoxi: '单证上传成功，已生成 SHA-256 存证指纹',
            shuju: xinDanzheng
        });
    });

    // 下载链下保存的原始电子单证文件（便于前端与课堂单证验真演示）
    luyou.get('/xiazai/:danzhengBianhao', (req, res) => {
        const danzhengBianhao = (req.params.danzhengBianhao || '').trim();
        const danzhengLiebiao = syDuquJson(danzhengWenjian, []);
        const danzhengJilu = danzhengLiebiao.find((xiang) => xiang.danzhengBianhao === danzhengBianhao);

        if (!danzhengJilu) {
            res.status(404).send({ cuowu: `未找到单证编号 ${danzhengBianhao} 对应的记录` });
            return;
        }

        const anquanWenjianming = path.basename(danzhengJilu.cunchuWenjianming || '');
        const wanzhengLujing = path.resolve(shangchuanMulu, anquanWenjianming);
        const muluQianzhui = path.resolve(shangchuanMulu) + path.sep;

        if (!wanzhengLujing.startsWith(muluQianzhui) || !fs.existsSync(wanzhengLujing)) {
            res.status(404).send({ cuowu: '单证原件文件不存在或已丢失' });
            return;
        }

        console.log('----------', '下载电子单证原件:', danzhengJilu.danzhengBianhao, danzhengJilu.danzhengMingcheng);
        res.download(wanzhengLujing, danzhengJilu.danzhengMingcheng);
    });

    // 上传电子单证原件进行防伪验真：重算 SHA-256 并与链上存证指纹比对（不保存待检文件）
    luyou.post('/heyan', shangchuanZhongjianjian.single('wenjian'), async (req, res) => {
        if (!req.file || !req.file.buffer || req.file.size === 0) {
            res.status(400).send({ cuowu: '请通过表单字段 wenjian 上传待验真的非空单证文件' });
            return;
        }

        const suyuanMa = (req.body?.suyuanMa || '').trim();
        const shangchuanWenjianming = huanyuanWenjianming(req.file.originalname);
        const shangchuanHash = syJisuanWenjianHash(req.file.buffer);

        let lianShuju;
        try {
            lianShuju = await syHuoquJiankangQukuailian();
        } catch (err) {
            res.status(503).send({ cuowu: err.message });
            return;
        }

        // 提取链上全部含 danzhengHash 的区块记录
        const quanzhengJilu = [];
        for (let i = 0; i < lianShuju.qukuaiLiebiao.length; i++) {
            const qukuai = lianShuju.qukuaiLiebiao[i];
            const data = qukuai?.data;
            if (!data || typeof data !== 'object' || !data.danzhengHash) {
                continue;
            }
            quanzhengJilu.push({
                qukuaiSuoyin: qukuai.index,
                qukuaiHash: qukuai.hash,
                suyuanMa: data.suyuanMa || '',
                shangpinMingcheng: data.shangpinMingcheng || '',
                huanjie: data.huanjie || '',
                huanjieMingcheng: data.huanjieMingcheng || data.huanjie || '',
                caozuoJuese: data.caozuoJuese || '',
                danzhengMingcheng: data.danzhengMingcheng || '',
                danzhengHash: data.danzhengHash,
                shijianchuo: data.shijianchuo || qukuai.timestamp
            });
        }

        const houxuanJilu = suyuanMa
            ? quanzhengJilu.filter((xiang) => xiang.suyuanMa === suyuanMa)
            : quanzhengJilu;
        const pipeiJilu = houxuanJilu.filter((xiang) => xiang.danzhengHash === shangchuanHash);

        if (pipeiJilu.length > 0) {
            const heyanTongguo = lianShuju.lianYouxiao;
            console.log('+++++++++++', `单证验真命中(${pipeiJilu.length}条)，链状态=${heyanTongguo}:`, shangchuanWenjianming);
            res.send({
                heyanTongguo,
                zhuangtai: heyanTongguo ? 'yizhi' : 'lian_yichang',
                xiaoxi: heyanTongguo
                    ? '单证原件指纹与区块链存证完全一致，文件真实未被篡改'
                    : '文件指纹虽与记录一致，但底层区块链校验异常，请检查节点账本',
                suyuanMa: suyuanMa || pipeiJilu[0].suyuanMa,
                shangchuanWenjianming,
                shangchuanHash,
                lianYouxiao: lianShuju.lianYouxiao,
                pipeiJilu
            });
            return;
        }

        if (suyuanMa && houxuanJilu.length > 0) {
            console.log('=-=-=-=-=-=', `单证验真不匹配(疑似被篡改) ${suyuanMa}:`, shangchuanWenjianming);
            res.send({
                heyanTongguo: false,
                zhuangtai: 'yicuangai',
                xiaoxi: '单证指纹不匹配！该文件可能已被篡改或并非链上存证原件',
                suyuanMa,
                shangchuanWenjianming,
                shangchuanHash,
                lianYouxiao: lianShuju.lianYouxiao,
                lianshangDanzhengLiebiao: houxuanJilu
            });
            return;
        }

        if (suyuanMa) {
            res.send({
                heyanTongguo: false,
                zhuangtai: 'wu_cunzheng',
                xiaoxi: `溯源码 ${suyuanMa} 尚未在区块链上存证任何单证指纹`,
                suyuanMa,
                shangchuanWenjianming,
                shangchuanHash,
                lianYouxiao: lianShuju.lianYouxiao,
                lianshangDanzhengLiebiao: []
            });
            return;
        }

        res.send({
            heyanTongguo: false,
            zhuangtai: 'weizhaodao',
            xiaoxi: '区块链全链中未检索到与该文件指纹匹配的存证记录（文件未存证或已被篡改）',
            suyuanMa: '',
            shangchuanWenjianming,
            shangchuanHash,
            lianYouxiao: lianShuju.lianYouxiao,
            pipeiJilu: []
        });
    });

    return luyou;
}

module.exports = {
    chuangjianDanzhengLuyou,
    danzhengWenjian,
    shangchuanMulu
};
