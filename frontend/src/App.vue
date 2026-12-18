<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 64 64" fill="none">
            <path d="M32 8 52 19v26L32 56 12 45V19Z" stroke="#3f6392" stroke-width="3"/>
            <path d="M32 8v48M12 19l40 26M52 19 12 45" stroke="#3f6392" stroke-width="1.4" opacity=".6"/>
            <circle cx="32" cy="32" r="6" fill="#3f6392"/>
          </svg>
        </div>
        <div>
          <div class="brand-title">琼港链 QG-CHAIN</div>
          <div class="brand-sub">FREE TRADE PORT · TRACEABILITY</div>
        </div>
      </div>

      <nav class="topnav">
        <router-link v-for="item in menu" :key="item.path" :to="item.path"
          class="nav-item" :class="{ active: route.path === item.path }">
          {{ item.label }}
        </router-link>
      </nav>

      <div class="topright">
        <span :class="['live-dot', online < 4 ? 'down' : '']"></span>
        <span>{{ online }}/4 NODES</span>
        <span style="color:#c8d2e0">|</span>
        <span :style="{ color: consensusOk ? '#3f6392' : '#b2605c' }">
          {{ consensusOk ? 'CONSENSUS OK' : 'SYNCING' }}
        </span>
      </div>
    </header>

    <main class="main">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>

    <footer class="footer">
      <span>QG-FTP-2026 · EPoA 背书权威证明 · 4 联盟节点 · Ed25519 角色签名 + Merkle 区块头</span>
      <span>本地运行 · 业务后端 4000 /api · 链节点 7101-7104</span>
    </footer>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute } from 'vue-router';
import { api } from './api';

const route = useRoute();
const menu = [
  { path: '/overview', label: '链网总览' },
  { path: '/batches', label: '批次建档' },
  { path: '/events', label: '流转上链' },
  { path: '/trace', label: '溯源验真' },
  { path: '/ledger', label: '账本浏览器' },
  { path: '/docs', label: '单证存证' }
];
const online = ref(0);
const consensusOk = ref(false);
let timer = null;

async function refreshStatus() {
  try {
    const data = await api.network();
    online.value = data.onlineCount;
    consensusOk.value = data.consensusOk;
  } catch { online.value = 0; consensusOk.value = false; }
}
onMounted(() => { refreshStatus(); timer = setInterval(refreshStatus, 8000); });
onUnmounted(() => clearInterval(timer));
</script>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity .18s ease, transform .18s ease; }
.fade-enter-from { opacity: 0; transform: translateY(6px); }
.fade-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
