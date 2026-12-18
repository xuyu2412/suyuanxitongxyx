'use strict';
const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const children = [];

function launch(label, command, args, delay) {
  setTimeout(() => {
    console.log(`\n[start] 启动 ${label} …`);
    const child = spawn(command, args, { cwd: ROOT, stdio: 'inherit', shell: process.platform === 'win32' });
    children.push(child);
    child.on('exit', (code) => {
      if (code && code !== 0) console.error(`[start] ${label} 退出，代码 ${code}`);
    });
  }, delay);
}

console.log('============================================================');
console.log(' 琼港链 · 自贸港跨境商品溯源与存证系统 一键启动');
console.log(' 联盟链 7101-7104 | 后端 4000 | 前端 5180');
console.log('============================================================');

launch('联盟链 4 节点', process.execPath, [path.join(ROOT, 'blockchain', 'launch.js')], 0);
launch('业务后端', process.execPath, [path.join(ROOT, 'backend', 'server.js')], 2600);
launch('Vue3 前端', 'npm', ['--prefix', 'frontend', 'run', 'dev'], 3600);

function stop() {
  console.log('\n[start] 正在关闭所有服务…');
  children.forEach((c) => { try { c.kill(); } catch {} });
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

setTimeout(() => {
  console.log('\n[start] 全部服务已启动 → 打开 http://127.0.0.1:5180');
  console.log('[start] 按 Ctrl+C 结束所有服务\n');
}, 5200);
