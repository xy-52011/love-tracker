import { createApp } from 'vue'
import router from './router'
import './style.css'
import App from './App.vue'
import { refreshProfile } from './services/auth'
import { supabase } from './lib/supabase'

// 启动时先恢复 Supabase session + profile 缓存，等完成后才挂载路由，
// 否则路由守卫可能在 session 未就绪时就判断"未登录"
async function bootstrap() {
  if (supabase) {
    try {
      // 先让 Supabase 从 localStorage 恢复 session（getSession 会触发恢复）
      await supabase.auth.getSession()
      // 再同步 profile 到本地缓存
      await refreshProfile()
    } catch {
      // 网络异常等情况静默降级，路由守卫会兜底处理
    }
  }

  const app = createApp(App)
  app.use(router)
  app.mount('#app')
}

bootstrap()
