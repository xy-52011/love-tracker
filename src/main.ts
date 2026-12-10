import { createApp } from 'vue'
import router from './router'
import './style.css'
import App from './App.vue'
import { refreshProfile } from './services/auth'

// 启动时恢复登录态：刷新页面/重开浏览器后，从 Supabase 持久化 session 同步回本地，
// 避免每次都要重新登录，同时校准 profile 缓存（含情侣绑定状态）
refreshProfile().catch(() => {})

const app = createApp(App)
app.use(router)
app.mount('#app')
