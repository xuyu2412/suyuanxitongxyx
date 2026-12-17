const readline = require('readline/promises');
const { stdin: input, stdout: output } = require('process');

const houduanDizhi = 'http://127.0.0.1:4000';

// 3 个自贸港业务角色默认操作提示
const jueseXuanxiang = {
    '1': {
        juese: 'gongyingshang',
        mingcheng: '海外供应商',
        morenHuanjie: 'chuchang_beian',
        morenDidian: '墨尔本工厂'
    },
    '2': {
        juese: 'wuliu',
        mingcheng: '保税物流仓',
        morenHuanjie: 'baoshui_ruku',
        morenDidian: '海口自贸港保税仓'
    },
    '3': {
        juese: 'haiguan',
        mingcheng: '自贸港海关',
        morenHuanjie: 'haiguan_fangxing',
        morenDidian: '海口综合保税区查验场'
    }
};

// 记住最近一次建档的商品溯源码与最近一次上传的单证信息，方便下一步直接回车复用
let zuijinSuyuanMa = 'FTP-2026-0001';
let zuijinDanzhengMingcheng = '';
let zuijinDanzhengHash = '';
let zuijinDanzhengNeirong = '';

/**
 * 询问单个字段输入，直接回车则使用默认值
 */
async function xunwenZiduan(duihua, tishiWenben, morenZhi) {
    const shuruNeirong = await duihua.question(`${tishiWenben} (默认 ${morenZhi}): `);
    const qingliHou = shuruNeirong.trim();
    return qingliHou || morenZhi;
}

/**
 * 发送请求到业务后端并统一解析 JSON
 */
async function qingqiuHouduan(lujing, peizhi = {}) {
    const xiangying = await fetch(`${houduanDizhi}${lujing}`, {
        method: peizhi.method || 'GET',
        headers: {
            'Content-Type': 'application/json',
            ...(peizhi.headers || {})
        },
        body: peizhi.body !== undefined ? JSON.stringify(peizhi.body) : undefined
    });

    const shuju = await xiangying.json();
    return { status: xiangying.status, ok: xiangying.ok, shuju };
}

/**
 * [1] 通过业务后端巡检 3 个区块链节点状态
 */
async function chakanJiedianZhuangtai() {
    console.log('\n*-*-*-*------****----- 通过业务后端巡检 3 个港口节点 -----');
    try {
        const { ok, shuju } = await qingqiuHouduan('/api/jiedian/zhuangtai');
        if (!ok) {
            console.log('=-=-=-=-=-=', '巡检失败:', shuju.cuowu);
            return;
        }
        console.log('全网一致性状态:', shuju.quanwangYizhi ? '一致且有效' : '存在离线或异常节点');
        shuju.jiedianLiebiao.forEach((jiedian) => {
            if (!jiedian.zaixian) {
                console.log(`[${jiedian.mingcheng} - ${jiedian.juese}] 离线 (${jiedian.cuowu})`);
                return;
            }
            console.log(
                `[${jiedian.mingcheng} - ${jiedian.juese}] 在线 | 块高: ${jiedian.blockCount} | 校验: ${jiedian.valid ? '正常' : '异常'} | 最新哈希: ${jiedian.latestHash}`
            );
        });
    } catch (err) {
        console.log('=-=-=-=-=-=', '请求业务后端失败，请确认已启动 npm start:', err.message);
    }
}

/**
 * [2] 登记新的跨境商品批次档案
 */
async function dengjiShangpin(duihua) {
    console.log('\n---------- 登记跨境商品批次档案 ----------');
    const shangpinBianma = await xunwenZiduan(duihua, '请输入商品编码 shangpinBianma', 'MILK-AU-900G');
    const shangpinMingcheng = await xunwenZiduan(duihua, '请输入商品名称 shangpinMingcheng', '澳洲进口成人奶粉');
    const yuanchandi = await xunwenZiduan(duihua, '请输入原产地 yuanchandi', '澳大利亚墨尔本');
    const zidingyiMa = (await duihua.question('请输入自定义溯源码 suyuanMa (直接回车自动生成): ')).trim();

    const qingqiuTi = {
        shangpinBianma,
        shangpinMingcheng,
        yuanchandi
    };
    if (zidingyiMa) {
        qingqiuTi.suyuanMa = zidingyiMa;
    }

    try {
        const { ok, status, shuju } = await qingqiuHouduan('/api/shangpin', {
            method: 'POST',
            body: qingqiuTi
        });
        if (!ok) {
            console.log('=-=-=-=-=-=', `建档失败 (${status}):`, shuju.cuowu);
            return;
        }
        zuijinSuyuanMa = shuju.shuju.suyuanMa;
        console.log('+++++++++++', '建档成功！分配溯源码:', zuijinSuyuanMa);
        console.log(JSON.stringify(shuju.shuju, null, 2));
    } catch (err) {
        console.log('=-=-=-=-=-=', '请求业务后端失败:', err.message);
    }
}

/**
 * [3] 查看链下已登记的商品列表
 */
async function chakanShangpinLiebiao() {
    console.log('\n---------- 链下商品批次档案列表 ----------');
    try {
        const { ok, shuju } = await qingqiuHouduan('/api/shangpin');
        if (!ok) {
            console.log('=-=-=-=-=-=', '查询失败:', shuju.cuowu);
            return;
        }
        if (shuju.shuju.length === 0) {
            console.log('暂无商品档案，请先执行菜单 [2] 登记商品');
            return;
        }
        shuju.shuju.forEach((xiang, idx) => {
            console.log(`[${idx + 1}] ${xiang.suyuanMa} | ${xiang.shangpinMingcheng} (${xiang.shangpinBianma}) | 原产地: ${xiang.yuanchandi}`);
        });
    } catch (err) {
        console.log('=-=-=-=-=-=', '请求业务后端失败:', err.message);
    }
}

/**
 * [4] 按角色提交流转事件上链
 */
async function tijiaoSuyuanShijian(duihua) {
    console.log('\n---------- 选择本次流转操作角色 ----------');
    console.log('[1] gongyingshang（海外供应商 - 允许: chuchang_beian, haiwai_fahuo）');
    console.log('[2] wuliu（保税物流仓 - 允许: haiyun_yunshu, baoshui_ruku, wenkong_xunjian）');
    console.log('[3] haiguan（自贸港海关 - 允许: baoguan_heyan, haiguan_fangxing）');

    const bianhao = (await duihua.question('请输入角色编号 (默认 1): ')).trim() || '1';
    const xuanzhongJuese = jueseXuanxiang[bianhao];
    if (!xuanzhongJuese) {
        console.log('=-=-=-=-=-=', '无效的角色编号');
        return;
    }

    const suyuanMa = await xunwenZiduan(duihua, '请输入溯源码 suyuanMa', zuijinSuyuanMa);
    const huanjie = await xunwenZiduan(duihua, '请输入流转环节 huanjie', xuanzhongJuese.morenHuanjie);
    const didian = await xunwenZiduan(duihua, '请输入操作地点 didian', xuanzhongJuese.morenDidian);
    const beizhu = await xunwenZiduan(duihua, '请输入备注 beizhu', '常规流转记录');

    const qingqiuTi = {
        suyuanMa,
        caozuoJuese: xuanzhongJuese.juese,
        huanjie,
        didian,
        beizhu
    };

    if (zuijinDanzhengHash) {
        const fujia = (await duihua.question(`是否附带最近上传的单证 ${zuijinDanzhengMingcheng}？(Y/n，默认 Y): `)).trim().toLowerCase();
        if (fujia !== 'n' && fujia !== 'no') {
            qingqiuTi.danzhengMingcheng = zuijinDanzhengMingcheng;
            qingqiuTi.danzhengHash = zuijinDanzhengHash;
        }
    }

    console.log('\n+-+-+-+-+-+', '即将发送给业务后端 POST /api/suyuan/shijian 的数据：');
    console.log(JSON.stringify(qingqiuTi, null, 2));

    try {
        const { ok, status, shuju } = await qingqiuHouduan('/api/suyuan/shijian', {
            method: 'POST',
            body: qingqiuTi
        });
        if (!ok) {
            console.log('=-=-=-=-=-=', `上链被拦截 (${status}):`, shuju.cuowu);
            return;
        }
        console.log(
            '+++++++++++',
            `上链成功！经由 ${shuju.shanglianJiedian} 挖出区块 #${shuju.qukuai.index}，hash: ${shuju.qukuai.hash}`
        );
    } catch (err) {
        console.log('=-=-=-=-=-=', '请求业务后端失败:', err.message);
    }
}

/**
 * [5] 一键测试业务规则拦截（未建档 404 + 角色越权 403）
 */
async function ceshiYewuLanjie() {
    console.log('\n*-*-*-*------****----- 开始测试业务校验拦截 -----');

    try {
        // 用例 A：提交不存在的溯源码，应返回 404
        const jieguoA = await qingqiuHouduan('/api/suyuan/shijian', {
            method: 'POST',
            body: {
                suyuanMa: 'FAKE-9999',
                caozuoJuese: 'gongyingshang',
                huanjie: 'chuchang_beian',
                didian: '测试地点'
            }
        });
        console.log(`[用例A - 未建档拦截] 状态码: ${jieguoA.status} (预期 404) | 返回: ${jieguoA.shuju.cuowu}`);

        // 用例 B：物流角色越权提交海关放行，应返回 403
        const jieguoB = await qingqiuHouduan('/api/suyuan/shijian', {
            method: 'POST',
            body: {
                suyuanMa: zuijinSuyuanMa,
                caozuoJuese: 'wuliu',
                huanjie: 'haiguan_fangxing',
                didian: '测试越权地点'
            }
        });
        console.log(`[用例B - 角色越权拦截] 状态码: ${jieguoB.status} (预期 403) | 返回: ${jieguoB.shuju.cuowu}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', '请求业务后端失败:', err.message);
    }
}

/**
 * [6] 上传模拟电子单证（链下存原件 + 提取 SHA-256 指纹）
 */
async function shangchuanMoniDanzheng(duihua) {
    console.log('\n---------- 上传模拟电子单证存证 ----------');
    const wenjianMing = await xunwenZiduan(duihua, '请输入单证文件名', 'haiguan_baoguandan.txt');
    const wenjianNeirong = await xunwenZiduan(
        duihua,
        '请输入模拟单证文本内容',
        `自贸港进口报关单 | 溯源码: ${zuijinSuyuanMa} | 结论: 检疫合格准予放行`
    );

    try {
        const biaodan = new FormData();
        const wenjianBlob = new Blob([wenjianNeirong], { type: 'text/plain;charset=utf-8' });
        biaodan.append('wenjian', wenjianBlob, wenjianMing);

        const xiangying = await fetch(`${houduanDizhi}/api/danzheng/shangchuan`, {
            method: 'POST',
            body: biaodan
        });
        const shuju = await xiangying.json();

        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', `单证上传失败 (${xiangying.status}):`, shuju.cuowu);
            return;
        }

        zuijinDanzhengMingcheng = shuju.shuju.danzhengMingcheng;
        zuijinDanzhengHash = shuju.shuju.danzhengHash;
        zuijinDanzhengNeirong = wenjianNeirong;
        console.log('+++++++++++', '单证存证成功！已记住指纹，下一步选菜单 [4] 可直接附带上链');
        console.log(JSON.stringify(shuju.shuju, null, 2));
    } catch (err) {
        console.log('=-=-=-=-=-=', '单证上传请求失败:', err.message);
    }
}

/**
 * [7] 绕过后端直连链节点防伪造攻防测试（无签名 / 伪造签名均应被链端 403 拒收）
 */
async function ceshiLianduanFangweizao() {
    console.log('\n*-*-*-*------****----- 链端防绕过 / 防伪造攻防测试 -----');
    const haiguanJiedian = 'http://127.0.0.1:3003/mineBlock';

    try {
        // 攻防 A：绕过后端直接发一条无签名海关放行给 3003 节点
        const resA = await fetch(haiguanJiedian, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                data: {
                    suyuanMa: zuijinSuyuanMa,
                    caozuoJuese: 'haiguan',
                    huanjie: 'haiguan_fangxing',
                    didian: '伪造地点'
                }
            })
        });
        const dataA = await resA.json();
        console.log(`[攻防A - 无签名直连链端] 状态码: ${resA.status} (预期 403) | 返回: ${dataA.error}`);

        // 攻防 B：携带伪造的公钥与假签名直连 3003 节点
        const resB = await fetch(haiguanJiedian, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                data: {
                    suyuanMa: zuijinSuyuanMa,
                    caozuoJuese: 'haiguan',
                    huanjie: 'haiguan_fangxing',
                    didian: '伪造地点',
                    gongyao: 'FAKE_PUBLIC_KEY',
                    qianming: 'FAKE_SIGNATURE'
                }
            })
        });
        const dataB = await resB.json();
        console.log(`[攻防B - 假公钥/假签名直连链端] 状态码: ${resB.status} (预期 403) | 返回: ${dataB.error}`);
    } catch (err) {
        console.log('=-=-=-=-=-=', '直连链节点测试失败（请确认 3003 节点已启动）:', err.message);
    }
}

/**
 * [8] 查询商品全链路溯源时间轴（GET /api/suyuan/:suyuanMa）
 */
async function chakanSuyuanShijianzhou(duihua) {
    console.log('\n---------- 查询商品全链路溯源时间轴 ----------');
    const suyuanMa = await xunwenZiduan(duihua, '请输入要查询的溯源码 suyuanMa', zuijinSuyuanMa);

    try {
        const { ok, status, shuju } = await qingqiuHouduan(`/api/suyuan/${encodeURIComponent(suyuanMa)}`);
        if (!ok) {
            console.log('=-=-=-=-=-=', `查询失败 (${status}):`, shuju.cuowu);
            return;
        }

        console.log('+++++++++++', `商品: ${shuju.shangpinXinxi.shangpinMingcheng} (${shuju.suyuanMa}) | 数据源: ${shuju.lianZhuangtai.laiyuanMingcheng}`);
        console.log(`链完整性: ${shuju.lianZhuangtai.lianYouxiao ? '有效' : '异常'} | 总记录: ${shuju.tongji.zongJiluShu} | 含单证: ${shuju.tongji.danzhengShu} | 已验签: ${shuju.tongji.yiQianmingShu}`);
        shuju.shijianzhou.forEach((tiao, idx) => {
            const qianmingBiaoji = !tiao.youQianming ? '历史无签名' : (tiao.qianmingYouxiao ? '签名有效' : '签名异常');
            const danzhengBiaoji = tiao.danzhengHash ? `单证: ${tiao.danzhengMingcheng} (${tiao.danzhengHash.slice(0, 10)}...)` : '无单证';
            console.log(
                `[${idx + 1}] 区块#${tiao.qukuaiSuoyin} | ${tiao.huanjieMingcheng}(${tiao.caozuoJuese}) | ${tiao.didian} | ${qianmingBiaoji} | ${danzhengBiaoji}`
            );
        });
    } catch (err) {
        console.log('=-=-=-=-=-=', '查询时间轴请求失败:', err.message);
    }
}

/**
 * [9] 模拟单证原件防伪验真（对比原文一致 vs 改 1 字篡改）
 */
async function ceshiDanzhengHeyan(duihua) {
    console.log('\n*-*-*-*------****----- 电子单证原件验真测试 -----');
    const suyuanMa = (await duihua.question(`请输入溯源码 (默认 ${zuijinSuyuanMa}，输入 ALL 不限溯源码): `)).trim() || zuijinSuyuanMa;
    const morenNeirong = zuijinDanzhengNeirong || `自贸港进口报关单 | 溯源码: ${zuijinSuyuanMa} | 结论: 检疫合格准予放行`;
    const daijianNeirong = await xunwenZiduan(duihua, '请输入待验真文本内容 (末尾随便改1个字即可测出篡改)', morenNeirong);

    try {
        const biaodan = new FormData();
        if (suyuanMa.toUpperCase() !== 'ALL') {
            biaodan.append('suyuanMa', suyuanMa);
        }
        biaodan.append('wenjian', new Blob([daijianNeirong], { type: 'text/plain;charset=utf-8' }), zuijinDanzhengMingcheng || 'daijian_danzheng.txt');

        const xiangying = await fetch(`${houduanDizhi}/api/danzheng/heyan`, {
            method: 'POST',
            body: biaodan
        });
        const shuju = await xiangying.json();

        if (!xiangying.ok) {
            console.log('=-=-=-=-=-=', `验真请求失败 (${xiangying.status}):`, shuju.cuowu);
            return;
        }

        console.log(
            shuju.heyanTongguo ? '+++++++++++' : '=-=-=-=-=-=',
            `验真结果: ${shuju.heyanTongguo ? '通过' : '不通过'} [${shuju.zhuangtai}] -> ${shuju.xiaoxi}`
        );
        console.log('待检文件哈希:', shuju.shangchuanHash);
        if (shuju.lianshangDanzhengLiebiao && shuju.lianshangDanzhengLiebiao.length > 0) {
            console.log('链上存证哈希:', shuju.lianshangDanzhengLiebiao[0].danzhengHash);
        }
    } catch (err) {
        console.log('=-=-=-=-=-=', '单证验真请求失败:', err.message);
    }
}

/**
 * 交互主菜单循环
 */
async function zhuxunhuan() {
    const duihua = readline.createInterface({ input, output });
    console.log('+-+-+-+-+-+-+-+-+', '业务后端交互测试工具已启动（目标: http://127.0.0.1:4000）');

    try {
        while (true) {
            console.log('\n==============================');
            console.log('[1] 巡检 3 个区块链节点状态');
            console.log('[2] 登记跨境商品批次档案 (建档)');
            console.log('[3] 查看已登记的商品档案列表');
            console.log('[4] 提交角色流转事件并路由上链 (自动Ed25519签名)');
            console.log('[5] 测试后端业务拦截 (404未建档 / 403角色越权)');
            console.log('[6] 上传模拟电子单证并提取 SHA-256 指纹');
            console.log('[7] 测试链端防绕过/防伪造签名拦截 (直连3003预期403)');
            console.log('[8] 查询商品全链路溯源时间轴 (含签名与单证核验)');
            console.log('[9] 电子单证原件防伪验真 (真原件 vs 篡改对比)');
            console.log('[0] 退出');

            const xuanxiang = (await duihua.question('请选择操作 (默认 1): ')).trim() || '1';

            if (xuanxiang === '1') {
                await chakanJiedianZhuangtai();
            } else if (xuanxiang === '2') {
                await dengjiShangpin(duihua);
            } else if (xuanxiang === '3') {
                await chakanShangpinLiebiao();
            } else if (xuanxiang === '4') {
                await tijiaoSuyuanShijian(duihua);
            } else if (xuanxiang === '5') {
                await ceshiYewuLanjie();
            } else if (xuanxiang === '6') {
                await shangchuanMoniDanzheng(duihua);
            } else if (xuanxiang === '7') {
                await ceshiLianduanFangweizao();
            } else if (xuanxiang === '8') {
                await chakanSuyuanShijianzhou(duihua);
            } else if (xuanxiang === '9') {
                await ceshiDanzhengHeyan(duihua);
            } else if (xuanxiang === '0') {
                console.log('----------', '已退出业务后端测试工具');
                break;
            } else {
                console.log('=-=-=-=-=-=', '无效菜单编号，请重新选择');
            }
        }
    } finally {
        duihua.close();
    }
}

zhuxunhuan().catch((err) => {
    console.log('=-=-=-=-=-=', '测试工具运行异常:', err.message);
});
