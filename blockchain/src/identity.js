'use strict';
const fs = require('fs');
const path = require('path');
const cfg = require('../consortium.json');
const { sha256, stableStringify, signText, verifyText } = require('./crypto');

const KEYS_DIR = path.join(__dirname, '..', 'keys');
const PRIVATE_FILE = path.join(KEYS_DIR, 'identities.json');
const PUBLIC_FILE = path.join(KEYS_DIR, 'registry.json');

/** 首次运行生成 4 个联盟成员密钥；私钥文件仅本机保存，不进仓库 */
function ensureIdentities() {
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  let identities = null;
  if (fs.existsSync(PRIVATE_FILE)) {
    try { identities = JSON.parse(fs.readFileSync(PRIVATE_FILE, 'utf8')); } catch { identities = null; }
  }
  if (!identities || typeof identities !== 'object') identities = {};

  let changed = false;
  for (const member of cfg.members) {
    if (!identities[member.id] || !identities[member.id].privateKey) {
      const pair = require('./crypto').makeKeyPair();
      identities[member.id] = { id: member.id, publicKey: pair.publicKey, privateKey: pair.privateKey };
      changed = true;
    }
  }
  if (changed) fs.writeFileSync(PRIVATE_FILE, JSON.stringify(identities, null, 2), 'utf8');
  return identities;
}

/** 导出链端验签用的纯公钥注册表（不含任何私钥） */
function syncRegistry(identities) {
  const registry = {};
  for (const member of cfg.members) {
    registry[member.id] = {
      id: member.id,
      name: member.name,
      org: member.org,
      publicKey: identities[member.id].publicKey,
      stages: member.stages
    };
  }
  fs.mkdirSync(KEYS_DIR, { recursive: true });
  fs.writeFileSync(PUBLIC_FILE, JSON.stringify(registry, null, 2), 'utf8');
  return registry;
}

function loadRegistry() {
  if (!fs.existsSync(PUBLIC_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(PUBLIC_FILE, 'utf8')); } catch { return null; }
}

function loadIdentities() {
  if (!fs.existsSync(PRIVATE_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(PRIVATE_FILE, 'utf8')); } catch { return null; }
}

module.exports = { ensureIdentities, syncRegistry, loadRegistry, loadIdentities, PRIVATE_FILE, PUBLIC_FILE, KEYS_DIR };
