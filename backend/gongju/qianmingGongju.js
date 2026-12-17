const crypto = require('crypto');
const path = require('path');
const { juesePeizhi } = require('../peizhi/juesePeizhi.js');
const { syDuquJson, syBaocunJson } = require('./bendiShuju.js');

// 后端私密密钥文件（包含私钥，仅后端签名使用，不对外暴露）
const miyaoWenjian = path.join(__dirname, '..', 'keys', 'jueseMiyao.json');
// 同步给区块链端的公开公钥白名单（只含公钥与环节权限，不含私钥）
const lianDuanBaimingdanWenjian = path.join(__dirname, '..', '..', 'blockchaindemo', 'keys', 'gongyaoBaimingdan.json');

/**
 * 公共能力：规范拼接待签名原文（固定字段顺序，排除 gongyao 与 qianming）
 */
function syPinjieDaiQianmingWenben(shijian) {
    const guifanDuixiang = {
        shijianBianhao: shijian.shijianBianhao || '',
        suyuanMa: shijian.suyuanMa || '',
        shangpinBianma: shijian.shangpinBianma || '',
        shangpinMingcheng: shijian.shangpinMingcheng || '',
        huanjie: shijian.huanjie || '',
        huanjieMingcheng: shijian.huanjieMingcheng || '',
        caozuoJuese: shijian.caozuoJuese || '',
        didian: shijian.didian || '',
        danzhengMingcheng: shijian.danzhengMingcheng || '',
        danzhengHash: shijian.danzhengHash || '',
        beizhu: shijian.beizhu || '',
        shijianchuo: shijian.shijianchuo || 0
    };
    return JSON.stringify(guifanDuixiang);
}

/**
 * 初始化 3 个自贸港角色的 Ed25519 密钥对，并同步公钥白名单给区块链端
 */
function chushihuaJueseMiyao() {
    let miyaoBiao = syDuquJson(miyaoWenjian, null);
    let youBianhua = false;

    if (!miyaoBiao || typeof miyaoBiao !== 'object') {
        miyaoBiao = {};
    }

    const jueseLiebiao = Object.keys(juesePeizhi);
    for (let i = 0; i < jueseLiebiao.length; i++) {
        const juese = jueseLiebiao[i];
        if (!miyaoBiao[juese] || !miyaoBiao[juese].gongyao || !miyaoBiao[juese].siyao) {
            const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
                publicKeyEncoding: { type: 'spki', format: 'pem' },
                privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
            });
            miyaoBiao[juese] = {
                juese,
                mingcheng: juesePeizhi[juese].mingcheng,
                gongyao: publicKey,
                siyao: privateKey
            };
            youBianhua = true;
        }
    }

    if (youBianhua) {
        syBaocunJson(miyaoWenjian, miyaoBiao);
        console.log('+++++++++++', '已生成 3 个自贸港角色的 Ed25519 密钥对');
    }

    // 同步导出纯公钥白名单给区块链节点验签使用
    const baimingdan = {};
    for (let i = 0; i < jueseLiebiao.length; i++) {
        const juese = jueseLiebiao[i];
        baimingdan[juese] = {
            juese,
            mingcheng: juesePeizhi[juese].mingcheng,
            gongyao: miyaoBiao[juese].gongyao,
            yunxuHuanjie: juesePeizhi[juese].yunxuHuanjie
        };
    }
    syBaocunJson(lianDuanBaimingdanWenjian, baimingdan);
    console.log('+-+-+-+-+-+-+-+-+', '已同步角色公钥白名单至区块链端');

    return miyaoBiao;
}

/**
 * 公共能力：使用指定角色的 Ed25519 私钥为溯源事件签名
 */
function syQianmingShijian(caozuoJuese, suyuanShijian) {
    const miyaoBiao = syDuquJson(miyaoWenjian, null) || chushihuaJueseMiyao();
    const jueseMiyao = miyaoBiao[caozuoJuese];

    if (!jueseMiyao || !jueseMiyao.siyao) {
        throw new Error(`未找到角色 ${caozuoJuese} 的签名私钥`);
    }

    const daiQianmingWenben = syPinjieDaiQianmingWenben(suyuanShijian);
    const qianmingBuffer = crypto.sign(null, Buffer.from(daiQianmingWenben, 'utf8'), jueseMiyao.siyao);

    return {
        ...suyuanShijian,
        gongyao: jueseMiyao.gongyao,
        qianming: qianmingBuffer.toString('base64')
    };
}

/**
 * 公共能力：计算任意文件 Buffer 的 SHA-256 指纹
 */
function syJisuanWenjianHash(wenjianBuffer) {
    return crypto.createHash('sha256').update(wenjianBuffer).digest('hex');
}

/**
 * 公共能力：验证单条链上溯源事件的 Ed25519 数字签名（兼容历史无签名旧块）
 */
function syYanzhengShijianQianming(shijian) {
    if (!shijian || typeof shijian !== 'object') {
        return { youQianming: false, qianmingYouxiao: null, shuoming: '非结构化区块载荷' };
    }

    const youQianming = Boolean(shijian.qianming || shijian.gongyao);
    if (!youQianming) {
        return {
            youQianming: false,
            qianmingYouxiao: null,
            shuoming: '历史无签名区块（兼容第一节旧数据）'
        };
    }

    if (!shijian.qianming || !shijian.gongyao) {
        return {
            youQianming: true,
            qianmingYouxiao: false,
            shuoming: '签名信息不完整（缺少 gongyao 或 qianming）'
        };
    }

    const miyaoBiao = syDuquJson(miyaoWenjian, null);
    const jueseMiyao = miyaoBiao ? miyaoBiao[shijian.caozuoJuese] : null;
    if (!jueseMiyao || shijian.gongyao !== jueseMiyao.gongyao) {
        return {
            youQianming: true,
            qianmingYouxiao: false,
            shuoming: '公钥与系统注册角色不匹配'
        };
    }

    try {
        const daiQianmingWenben = syPinjieDaiQianmingWenben(shijian);
        const yanzhengTongguo = crypto.verify(
            null,
            Buffer.from(daiQianmingWenben, 'utf8'),
            jueseMiyao.gongyao,
            Buffer.from(shijian.qianming, 'base64')
        );
        return {
            youQianming: true,
            qianmingYouxiao: yanzhengTongguo,
            shuoming: yanzhengTongguo ? 'Ed25519 签名验真通过' : 'Ed25519 签名验真失败'
        };
    } catch (err) {
        return {
            youQianming: true,
            qianmingYouxiao: false,
            shuoming: `签名格式异常: ${err.message}`
        };
    }
}

module.exports = {
    syPinjieDaiQianmingWenben,
    chushihuaJueseMiyao,
    syQianmingShijian,
    syYanzhengShijianQianming,
    syJisuanWenjianHash,
    miyaoWenjian,
    lianDuanBaimingdanWenjian
};
