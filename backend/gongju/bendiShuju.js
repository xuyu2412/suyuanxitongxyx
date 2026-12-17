const fs = require('fs');
const path = require('path');

/**
 * 确保存储目录存在，不存在时自动递归创建
 */
function querenMuluCunzai(muluLujing) {
    if (!fs.existsSync(muluLujing)) {
        fs.mkdirSync(muluLujing, { recursive: true });
    }
}

/**
 * 公共能力：读取链下 JSON 文件，不存在或解析失败时返回默认值
 */
function syDuquJson(wenjianLujing, morenZhi = []) {
    if (!wenjianLujing || !fs.existsSync(wenjianLujing)) {
        return morenZhi;
    }

    try {
        const wenbenNeirong = fs.readFileSync(wenjianLujing, 'utf8');
        if (!wenbenNeirong.trim()) {
            return morenZhi;
        }
        return JSON.parse(wenbenNeirong);
    } catch (err) {
        console.log('=-=-=-=-=-=', '读取链下 JSON 失败:', wenjianLujing, err.message);
        return morenZhi;
    }
}

/**
 * 公共能力：将数据格式化写入链下 JSON 文件
 */
function syBaocunJson(wenjianLujing, shujuNeirong) {
    if (!wenjianLujing) {
        return;
    }
    const muluLujing = path.dirname(wenjianLujing);
    querenMuluCunzai(muluLujing);
    fs.writeFileSync(wenjianLujing, JSON.stringify(shujuNeirong, null, 2), 'utf8');
}

module.exports = {
    syDuquJson,
    syBaocunJson
};
