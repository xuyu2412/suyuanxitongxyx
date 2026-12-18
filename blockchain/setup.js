'use strict';
const { ensureIdentities, syncRegistry, PRIVATE_FILE, PUBLIC_FILE } = require('./src/identity');
const cfg = require('./consortium.json');
const identities = ensureIdentities();
const registry = syncRegistry(identities);
console.log('联盟成员身份初始化完成：');
for (const m of cfg.members) {
  console.log(`  - ${m.name} (${m.id})  公钥指纹 ${require('./src/crypto').sha256(registry[m.id].publicKey).slice(0, 16)}…`);
}
console.log(`私钥文件（不上传仓库）: ${PRIVATE_FILE}`);
console.log(`公钥注册表: ${PUBLIC_FILE}`);
