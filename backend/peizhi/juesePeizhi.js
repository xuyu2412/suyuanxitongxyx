/**
 * 自贸港 3 个记账节点与角色权限配置
 * （仅校验角色与环节归属，不卡流转先后顺序，方便课堂演示和多次巡检）
 */
const juesePeizhi = {
    gongyingshang: {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        apiDizhi: 'http://127.0.0.1:3001',
        p2pDuankou: 2727,
        yunxuHuanjie: ['chuchang_beian', 'haiwai_fahuo']
    },
    wuliu: {
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        apiDizhi: 'http://127.0.0.1:3002',
        p2pDuankou: 2728,
        yunxuHuanjie: ['haiyun_yunshu', 'baoshui_ruku', 'wenkong_xunjian']
    },
    haiguan: {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        apiDizhi: 'http://127.0.0.1:3003',
        p2pDuankou: 2729,
        yunxuHuanjie: ['baoguan_heyan', 'haiguan_fangxing']
    }
};

// 环节英文标识到中文展示名称的映射表
const huanjieMingchengBiao = {
    chuchang_beian: '出厂备案',
    haiwai_fahuo: '海外离港发货',
    haiyun_yunshu: '国际海运运输',
    baoshui_ruku: '自贸港保税入库',
    wenkong_xunjian: '保税仓温控巡检',
    baoguan_heyan: '报关单证核验',
    haiguan_fangxing: '自贸港海关查验放行'
};

module.exports = {
    juesePeizhi,
    huanjieMingchengBiao
};
