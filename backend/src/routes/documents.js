'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { hashBuffer } = require('../../../blockchain/src/crypto');
const { UPLOAD_DIR } = require('../config');
const { getDocuments, saveDocuments, ensureDirs } = require('../store');
const { trustedLedger } = require('../chainClient');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

function safeName(name) {
  return path.basename(String(name || 'unnamed.bin')).replace(/[<>:"/\\|?*]/g, '_');
}

function documentRoutes() {
  const router = express.Router();
  ensureDirs();

  router.get('/danzheng', (req, res) => res.json({ shuju: getDocuments() }));

  /** 链下存原件 + 计算 SHA-256 指纹，指纹随流转事件上链锚定 */
  router.post('/danzheng/shangchuan', upload.single('wenjian'), (req, res) => {
    if (!req.file || !req.file.buffer || req.file.size === 0) {
      return res.status(400).json({ error: '请通过表单字段 wenjian 上传非空文件' });
    }
    const originalName = safeName(req.file.originalname);
    const storedName = `${Date.now()}-${originalName}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, storedName), req.file.buffer);
    const record = {
      docId: `DOC-${Date.now()}`,
      docName: originalName,
      docHash: hashBuffer(req.file.buffer),
      size: req.file.size,
      mime: req.file.mimetype || 'application/octet-stream',
      storedName,
      uploadedAt: new Date().toISOString()
    };
    const list = getDocuments();
    list.push(record);
    saveDocuments(list);
    return res.status(201).json({ message: '单证原件已存证并生成 SHA-256 指纹', shuju: record });
  });

  router.get('/danzheng/xiazai/:docId', (req, res) => {
    const record = getDocuments().find((d) => d.docId === req.params.docId);
    if (!record) return res.status(404).json({ error: '单证记录不存在' });
    const file = path.resolve(UPLOAD_DIR, path.basename(record.storedName || ''));
    if (!file.startsWith(path.resolve(UPLOAD_DIR) + path.sep) || !fs.existsSync(file)) {
      return res.status(404).json({ error: '单证原件丢失' });
    }
    return res.download(file, record.docName);
  });

  /** 重新计算待验文件哈希，与链上 docHash 锚点比对判定是否被篡改 */
  router.post('/danzheng/heyan', upload.single('wenjian'), async (req, res) => {
    if (!req.file || !req.file.buffer) return res.status(400).json({ error: '请上传待验真文件 wenjian' });
    const batchId = String((req.body && req.body.batchId) || '').trim();
    const uploadHash = hashBuffer(req.file.buffer);
    let ledger;
    try { ledger = await trustedLedger(); }
    catch (err) { return res.status(503).json({ error: err.message }); }

    const anchors = [];
    for (const block of ledger.blocks) {
      for (const tx of block.txs || []) {
        if (!tx.docHash) continue;
        if (batchId && tx.batchId !== batchId) continue;
        anchors.push({ height: block.header.height, blockHash: block.hash, batchId: tx.batchId, docName: tx.docName, docHash: tx.docHash, timestamp: tx.timestamp });
      }
    }
    const matched = anchors.filter((a) => a.docHash === uploadHash);
    const passed = matched.length > 0 && ledger.chainValid;
    return res.json({
      passed,
      status: passed ? 'genuine' : (anchors.length > 0 ? 'tampered' : 'no_anchor'),
      message: passed
        ? '文件指纹与链上存证锚点完全一致，原件真实未被篡改'
        : (anchors.length > 0 ? '指纹不匹配：文件可能被篡改，或并非已锚定的原件' : '链上未检索到对应批次的单证存证锚点'),
      uploadHash,
      batchId,
      fileName: safeName(req.file.originalname),
      chainValid: ledger.chainValid,
      matched,
      anchors
    });
  });

  return router;
}

module.exports = { documentRoutes };
