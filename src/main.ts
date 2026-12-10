import { createApp } from 'vue'
import router from './router'
import './style.css'
import App from './App.vue'
import { restoreSession, initAuthListener } from './services/auth'

// 启动时先恢复登录态（自定义存储 + Supabase 双重保障），等完成后再挂载路由
async function bootstrap() {
  // 监听 token 刷新，自动同步到自定义存储
  initAuthListener()

  try {
    await restoreSession()
  } catch {
    // 网络异常等情况静默降级，路由守卫会兜底
  }

  const app = createApp(App)
  app.use(router)
  app.mount('#app')
}

bootstrap()
