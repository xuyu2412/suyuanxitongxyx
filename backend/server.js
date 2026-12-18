'use strict';
const express = require('express');
const cors = require('cors');
const { PORT, consortium } = require('./src/config');
const { ensureDirs } = require('./src/store');
const { systemRoutes } = require('./src/routes/system');
const { batchRoutes } = require('./src/routes/batches');
const { traceRoutes } = require('./src/routes/trace');
const { documentRoutes } = require('./src/routes/documents');
const { ensureIdentities, syncRegistry } = require('../blockchain/src/identity');

const identities = ensureIdentities();
syncRegistry(identities);
ensureDirs();

const app = express();
app.use(cors());
app.use(express.json({ limit: '4mb' }));

app.use('/api', systemRoutes());
app.use('/api', batchRoutes());
app.use('/api', traceRoutes());
app.use('/api', documentRoutes());

app.use('/api', (req, res) => res.status(404).json({ error: `接口不存在: ${req.method} ${req.originalUrl}` }));

app.use((err, req, res, next) => {
  if (!err) return next();
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: '单证文件不能超过 8MB' });
  console.error('[backend] 异常:', err.message);
  return res.status(400).json({ error: err.message || '请求处理失败' });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[backend] 业务后端就绪 → http://127.0.0.1:${PORT}/api`);
  console.log(`[backend] 联盟链 ${consortium.chainName} | ${consortium.consensus.total} 节点 | 背书阈值 ${consortium.consensus.quorum}`);
});
