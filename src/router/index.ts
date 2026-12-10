import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { isSessionValid, getAuthState, refreshProfile } from '@/services/auth'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Welcome',
    component: () => import('@/views/Welcome.vue'),
    meta: { title: '欢迎', requiresAuth: false },
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { title: '登录', requiresAuth: false },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/Register.vue'),
    meta: { title: '注册', requiresAuth: false },
  },
  {
    path: '/bind',
    name: 'Bind',
    component: () => import('@/views/Bind.vue'),
    meta: { title: '绑定TA', requiresAuth: true },
  },
  {
    path: '/home',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { title: '双人世界', requiresAuth: true, requiresBind: true },
  },
  {
    path: '/diary',
    name: 'Diary',
    component: () => import('@/views/Diary.vue'),
    meta: { title: '时间线', requiresAuth: true, requiresBind: true },
  },
  {
    path: '/chat',
    name: 'Chat',
    component: () => import('@/views/Chat.vue'),
    meta: { title: '聊天', requiresAuth: true, requiresBind: true },
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('@/views/Admin.vue'),
    meta: { title: '管理员后台', requiresAuth: true },
  },
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

/**
 * 路由守卫
 * - requiresAuth: 需要登录才能进入
 * - requiresBind: 需要已绑定情侣才能进入
 */
router.beforeEach(async (to, _from, next) => {
  const baseTitle = '情侣时光 · 我们的小确幸'
  document.title = to.meta.title ? `${to.meta.title} · ${baseTitle}` : baseTitle

  const needAuth = to.meta.requiresAuth
  const needBind = to.meta.requiresBind

  if (!needAuth) {
    // 不需要鉴权的页面直接放行
    return next()
  }

  // 校验登录态（session 有效则自动恢复 profile 缓存）
  let valid = await isSessionValid()
  if (valid) {
    await refreshProfile()  // 同步 profile 到 localStorage
    valid = await isSessionValid()  // 二次确认
  }
  if (!valid) {
    return next({ name: 'Login', query: { redirect: to.fullPath } })
  }

  // 校验绑定态（路由跳转时读 localStorage 缓存，快）
  if (needBind) {
    const state = getAuthState()
    if (!state.isBound) {
      return next({ name: 'Bind' })
    }
  }

  next()
})

export default router
