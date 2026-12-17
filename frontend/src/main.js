import { createApp } from 'vue';
import ElementPlus from 'element-plus';
import zhCn from 'element-plus/es/locale/lang/zh-cn';
import 'element-plus/dist/index.css';
import { Monitor, EditPen, Search } from '@element-plus/icons-vue';
import App from './App.vue';
import router from './router/index.js';
import './style.css';

const app = createApp(App);

// 注册常用侧边栏图标组件
app.component('Monitor', Monitor);
app.component('EditPen', EditPen);
app.component('Search', Search);

// 挂载路由与 Element Plus（启用中文语言包）
app.use(router);
app.use(ElementPlus, { locale: zhCn });
app.mount('#app');
