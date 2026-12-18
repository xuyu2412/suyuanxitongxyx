import { createApp } from 'vue';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './App.vue';
import Overview from './views/Overview.vue';
import Batches from './views/Batches.vue';
import Events from './views/Events.vue';
import Trace from './views/Trace.vue';
import Ledger from './views/Ledger.vue';
import Documents from './views/Documents.vue';
import './styles.css';

const routes = [
  { path: '/', redirect: '/overview' },
  { path: '/overview', component: Overview, meta: { label: '链网总览' } },
  { path: '/batches', component: Batches, meta: { label: '批次建档' } },
  { path: '/events', component: Events, meta: { label: '流转上链' } },
  { path: '/trace', component: Trace, meta: { label: '溯源验真' } },
  { path: '/ledger', component: Ledger, meta: { label: '账本浏览器' } },
  { path: '/docs', component: Documents, meta: { label: '单证存证' } }
];

const router = createRouter({ history: createWebHashHistory(), routes });
createApp(App).use(router).mount('#app');
