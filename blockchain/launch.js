'use strict';
const { spawn } = require('child_process');
const path = require('path');
const cfg = require('./consortium.json');
const { ensureIdentities, syncRegistry } = require('./src/identity');

ensureIdentities();
syncRegistry(ensureIdentities());

const children = [];
cfg.members.forEach((member, index) => {
  setTimeout(() => {
    const child = spawn(process.execPath, [path.join(__dirname, 'node.js'), '--node', member.id], {
      cwd: __dirname,
      stdio: 'inherit'
    });
    children.push(child);
    child.on('exit', (code) => {
      if (code && code !== 0) console.error(`[launcher] ${member.id} 节点异常退出 (${code})`);
    });
  }, index * 260);
});

function shutdown() {
  children.forEach((c) => { try { c.kill(); } catch {} });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

// 等待全部节点就绪，便于上层一键脚本判断
setTimeout(async () => {
  let ready = 0;
  for (const member of cfg.members) {
    try {
      const r = await fetch(`http://127.0.0.1:${member.port}/chain/info`);
      if (r.ok) ready += 1;
    } catch {}
  }
  console.log(`[launcher] 联盟链节点就绪 ${ready}/${cfg.members.length}（共识法定人数 ${cfg.consensus.quorum}）`);
}, 2200);
