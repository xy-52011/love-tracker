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
  if (data.user) {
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
  
  if (data.user) {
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
  return Boolean(data.session)
}

/**
 * 从云端重新拉取自己的 profile 并刷新本地缓存
 * 用于：绑定成功后刷新、页面刷新后校准
 */
export async function refreshProfile(): Promise<AuthState> {
  if (!isSupabaseReady()) return getAuthState()
  const supabase = getSupabase()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.user) {
    localStorage.removeItem('love-tracker:profile')
    return getAuthState()
  }
  await syncProfile(session.user.id)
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
