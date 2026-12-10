/**
 * 认证服务 — 统一封装 Supabase Auth + profiles 表同步
 * 
 * 设计原则（踩坑经验教训）：
 * 1. 业务代码只调用 service 层，不直接操作 supabase.auth
 * 2. Supabase 未配置时，所有方法抛明确错误，让 UI 层静默降级
 * 3. 登录成功后自动同步 profiles 表
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { Profile, AuthState } from '@/types'

// ===== 自定义 session 持久化（不依赖 Supabase 内部存储）=====
const SESSION_KEY = 'love-tracker:session'

function saveSession(session: { access_token: string; refresh_token: string; expires_at?: number }) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch { /* storage full or disabled */ }
}

function loadSession(): { access_token: string; refresh_token: string; expires_at?: number } | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem('love-tracker:profile')
  } catch { /* ignore */ }
}

/**
 * 启动时恢复登录态：从 localStorage 读取保存的 token，调用 setSession 恢复
 * 如果 Supabase 自己的 session 也还在，优先用 Supabase 的
 */
export async function restoreSession(): Promise<boolean> {
  if (!isSupabaseReady()) return false
  const supabase = getSupabase()

  // 先检查 Supabase 自己的 session 是否还在
  const { data: { session: sbSession } } = await supabase.auth.getSession()
  if (sbSession?.user) {
    // Supabase session 有效，同步到自定义存储
    saveSession({
      access_token: sbSession.access_token,
      refresh_token: sbSession.refresh_token,
      expires_at: sbSession.expires_at,
    })
    await syncProfile(sbSession.user.id)
    return true
  }

  // Supabase session 没了，尝试从自定义存储恢复
  const saved = loadSession()
  if (!saved) return false

  try {
    const { data, error } = await supabase.auth.setSession({
      access_token: saved.access_token,
      refresh_token: saved.refresh_token,
    })
    if (error || !data.session?.user) {
      clearSession()
      return false
    }
    // 恢复成功，更新保存的 token（可能被刷新了）
    saveSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    })
    await syncProfile(data.session.user.id)
    return true
  } catch {
    clearSession()
    return false
  }
}

/**
 * 初始化认证监听：当 Supabase 自动刷新 token 时，同步更新自定义存储
 * 应在 app 启动时调用一次
 */
export function initAuthListener(): void {
  if (!isSupabaseReady()) return
  const supabase = getSupabase()
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      // token 刷新或登录成功，同步到自定义存储
      saveSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: session.expires_at,
      })
    } else {
      // 登出或 session 过期，清除自定义存储
      clearSession()
    }
  })
}

/**
 * 用户注册（邮箱 + 密码 + 昵称）
 * Supabase 配置缺失时抛错
 */
export async function register(email: string, password: string, nickname: string): Promise<AuthState> {
  if (!isSupabaseReady()) {
    throw new Error('请先在 .env.local 中配置 Supabase 变量')
  }
  
  const supabase = getSupabase()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nickname } },
  })
  
  if (error) throw new Error(`注册失败：${error.message}`)
  
  // 注册成功后，自动从 profiles 表读取完整档案
  if (data.session && data.user) {
    saveSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    })
    await syncProfile(data.user.id)
    return getAuthState()
  }
  
  // 如果要求邮箱验证，可能 session 为空
  throw new Error('注册成功！请检查邮箱完成验证后再登录')
}

/**
 * 用户登录
 */
export async function login(email: string, password: string): Promise<AuthState> {
  if (!isSupabaseReady()) {
    throw new Error('请先在 .env.local 中配置 Supabase 变量')
  }
  
  const supabase = getSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  
  if (error) throw new Error(`登录失败：${error.message}`)
  
  if (data.session && data.user) {
    // 显式保存 session 到自定义存储
    saveSession({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_at: data.session.expires_at,
    })
    await syncProfile(data.user.id)
  }
  
  return getAuthState()
}

/**
 * 退出登录
 */
export async function logout(): Promise<void> {
  if (!isSupabaseReady()) return
  const supabase = getSupabase()
  await supabase.auth.signOut()
  clearSession()
}

/**
 * 同步 profiles 表（登录后/更新资料后调用）
 */
async function syncProfile(userId: string): Promise<Profile | null> {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single()
  
  if (error || !data) {
    // profile 缺失（可能注册时 trigger 未生效），用 RPC 兜底补建
    const { data: created, error: createErr } = await supabase.rpc('ensure_my_profile')
    if (createErr || !created) {
      console.warn('[auth] syncProfile 失败：', (error || createErr)?.message)
      return null
    }
    localStorage.setItem('love-tracker:profile', JSON.stringify(created))
    return created as Profile
  }

  // 缓存到 localStorage（方便快速读取）
  localStorage.setItem('love-tracker:profile', JSON.stringify(data))
  return data
}

/**
 * 获取当前登录态（同步读 + 异步校验）
 */
export function getAuthState(): AuthState {
  // 先读 localStorage 缓存，保证页面初始化就能拿到状态
  const cached = localStorage.getItem('love-tracker:profile')
  
  const profile: Profile | null = cached ? JSON.parse(cached) : null
  const isBound = Boolean(profile?.couple_id && profile?.partner_id)
  
  return {
    userId: profile?.id ?? null,
    nickname: profile?.nickname ?? null,
    coupleId: profile?.couple_id ?? null,
    isBound,
  }
}

/**
 * 监听登录态变化（Vue 组件里用）
 */
export function onAuthChange(callback: (state: AuthState) => void) {
  if (!isSupabaseReady()) {
    // 未配置时，直接返回空函数
    callback(getAuthState())
    return () => {}
  }
  
  const supabase = getSupabase()
  const { data } = supabase.auth.onAuthStateChange(async (_event, session) => {
    if (session?.user) {
      await syncProfile(session.user.id)
    } else {
      localStorage.removeItem('love-tracker:profile')
    }
    callback(getAuthState())
  })
  
  return data.subscription.unsubscribe
}

/**
 * 校验当前 session 是否有效（路由守卫用）
 */
export async function isSessionValid(): Promise<boolean> {
  if (!isSupabaseReady()) return false
  const supabase = getSupabase()
  const { data } = await supabase.auth.getSession()
  if (data.session) return true
  // Supabase session 没有，检查自定义存储
  return loadSession() !== null
}

/**
 * 从云端重新拉取自己的 profile 并刷新本地缓存
 * 用于：绑定成功后刷新、页面刷新后校准
 */
export async function refreshProfile(): Promise<AuthState> {
  if (!isSupabaseReady()) return getAuthState()
  // 先尝试恢复 session（自定义存储 + Supabase 存储双重保障）
  const restored = await restoreSession()
  if (!restored) {
    clearSession()
    return getAuthState()
  }
  return getAuthState()
}

/**
 * 获取另一半的公开资料（昵称/头像）
 */
export async function getPartnerProfile(): Promise<Profile | null> {
  if (!isSupabaseReady()) return null
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.userId) return null

  const { data: me, error } = await supabase
    .from('profiles')
    .select('partner_id')
    .eq('id', state.userId)
    .single()

  if (error || !me?.partner_id) return null

  const { data, error: err2 } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', me.partner_id)
    .single()

  if (err2) return null
  return data
}
