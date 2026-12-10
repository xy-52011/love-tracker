/**
 * Supabase 客户端封装（统一鉴权/Storage/Realtime 调用）
 * 
 * 使用前：
 * 1. 复制 .env.example 为 .env.local
 * 2. 填入 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY
 * 3. 在 Supabase Dashboard 执行 supabase/schema.sql 建表
 */
import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

// 开发环境没配变量时，返回占位客户端（不会真的请求）
const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

export const supabase: SupabaseClient | null = isConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
        storageKey: 'love-tracker-auth',
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    })
  : null

/**
 * 获取 Supabase 客户端（未配置时抛友好错误，方便换 Agent 排查）
 */
export function getSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase 未配置！请：\n' +
      '1. 复制 .env.example 为 .env.local\n' +
      '2. 填入 VITE_SUPABASE_URL 和 VITE_SUPABASE_ANON_KEY\n' +
      '3. 在 Supabase Dashboard 执行 supabase/schema.sql 建表'
    )
  }
  return supabase
}

/**
 * 判断当前是否已配置好 Supabase（页面可用这个做引导）
 */
export function isSupabaseReady(): boolean {
  return isConfigured
}
