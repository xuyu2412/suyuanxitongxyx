const express = require('express');
const cors = require('cors');
const { chushihuaJueseMiyao } = require('./gongju/qianmingGongju.js');
const { chuangjianJiedianLuyou } = require('./luyou/jiedianLuyou.js');
const { chuangjianShangpinLuyou } = require('./luyou/shangpinLuyou.js');
const { chuangjianSuyuanLuyou } = require('./luyou/suyuanLuyou.js');
const { chuangjianDanzhengLuyou } = require('./luyou/danzhengLuyou.js');

const fuwuDuankou = Number(process.env.PORT) || 4000;
const app = express();

// 启动前确保 3 个角色的 Ed25519 密钥对与链端公钥白名单已初始化
chushihuaJueseMiyao();

// 基础中间件
app.use(cors());
app.use(express.json());

// 根路径健康检查
app.get('/api/jiankang', (req, res) => {
    res.send({
        zhuangtai: 'ok',
        fuwu: '自贸港跨境溯源业务后端'
    });
});

// 按业务挂载路由模块
app.use('/api/jiedian', chuangjianJiedianLuyou());
app.use('/api/shangpin', chuangjianShangpinLuyou());
app.use('/api/suyuan', chuangjianSuyuanLuyou());
app.use('/api/danzheng', chuangjianDanzhengLuyou());

// 统一兜底处理文件上传等异常，返回规范 JSON
app.use((err, req, res, next) => {
    if (!err) {
        next();
        return;
    }
    console.log('=-=-=-=-=-=', '后端中间件捕获异常:', err.message);
    if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).send({ cuowu: '单证文件大小不能超过 10MB' });
        return;
    }
    res.status(400).send({ cuowu: err.message || '请求处理失败' });
});

app.listen(fuwuDuankou, () => {
    console.log('+-+-+-+-+-+-+-+-+', `业务后端已启动: http://127.0.0.1:${fuwuDuankou}`);
});
