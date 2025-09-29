import { createApp } from 'vue'
// @ts-ignore
import App from './App.vue'
import Signture from '../src'

const app = createApp(App)
// 作为组件注册（当前导出为组件而非插件）
app.component('Signture', Signture as any)
app.mount('#app')