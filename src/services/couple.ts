/**
 * 情侣档案服务 — 邀请码生成、双人绑定、情侣数据 CRUD
 * 
 * 核心流程：
 * 1. 用户A登录后 → 创建 couples 表一行 → 生成 6 位邀请码
 * 2. 用户B登录后 → 输入 A 的邀请码 → 查到 couples 记录 → 双方 profiles 表更新 partner_id + couple_id
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import { getAuthState } from './auth'
import type { Couple } from '@/types'

/**
 * 创建情侣档案（自己发起邀请）
 * 通过数据库安全函数完成：建 couples 行 + 更新自己 profile.couple_id + 生成邀请码
 * 返回生成的 Couple + 邀请码
 */
export async function createCouple(startDate?: string, name?: string): Promise<{ couple: Couple; inviteCode: string }> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.userId) throw new Error('请先登录')
  if (state.isBound) throw new Error('你已经有情侣空间了')

  const { data, error } = await supabase.rpc('create_my_couple', {
    p_name: name || '我们的小世界',
    p_start_date: startDate || null,
  })

  if (error) throw new Error(error.message || '创建情侣空间失败')
  const couple = data as Couple
  return { couple, inviteCode: couple.invite_code || '' }
}

/**
 * 用邀请码加入情侣空间（作为被邀请方）
 * 通过数据库安全函数完成双方的 partner_id 绑定
 */
export async function joinCoupleWithCode(inviteCode: string): Promise<Couple> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.userId) throw new Error('请先登录')
  if (state.isBound) throw new Error('你已经有情侣空间了')

  const { data, error } = await supabase.rpc('join_couple_by_code', {
    p_code: inviteCode.trim().toUpperCase(),
  })

  if (error) throw new Error(error.message || '绑定失败')
  return data as Couple
}

/**
 * 重新生成邀请码（发起方邀请过期时用）
 */
export async function renewInviteCode(): Promise<string> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('renew_invite_code')
  if (error) throw new Error(error.message || '重新生成失败')
  return data as string
}

/**
 * 获取当前情侣档案
 */
export async function getMyCouple(): Promise<Couple | null> {
  if (!isSupabaseReady()) return null
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) return null
  
  const { data, error } = await supabase
    .from('couples')
    .select('*')
    .eq('id', state.coupleId)
    .single()
  
  if (error) return null
  return data
}

/**
 * 更新情侣档案（名称/在一起日期）
 */
export async function updateCouple(patch: Partial<Pick<Couple, 'name' | 'start_date'>>): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) throw new Error('还没有情侣空间')
  
  const { error } = await supabase
    .from('couples')
    .update(patch)
    .eq('id', state.coupleId)
  
  if (error) throw new Error(`更新失败：${error.message}`)
}

/**
 * 实时监听情侣档案变化（背景图更新等）
 * @returns 取消订阅函数
 */
export function subscribeToCouple(coupleId: string, onChange: (couple: Couple) => void): () => void {
  if (!isSupabaseReady()) return () => {}
  
  const supabase = getSupabase()
  const channel = supabase
    .channel(`couple-${coupleId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'couples', filter: `id=eq.${coupleId}` },
      (payload) => {
        onChange(payload.new as Couple)
      }
    )
    .subscribe()
  
  return () => channel.unsubscribe()
}
