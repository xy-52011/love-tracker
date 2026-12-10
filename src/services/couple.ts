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
 * 生成 6 位邀请码（排除易混字符 0/O/1/I）
 */
function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

/**
 * 创建情侣档案（自己发起邀请）
 * 返回生成的 Couple + 邀请码
 */
export async function createCouple(startDate?: string, name?: string): Promise<{ couple: Couple; inviteCode: string }> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.userId) throw new Error('请先登录')
  
  // 如果已经绑定过，不允许再创建
  if (state.isBound) throw new Error('你已经有情侣空间了')
  
  // 生成唯一邀请码（重试 3 次避免冲突）
  let inviteCode = generateInviteCode()
  let attempts = 0
  while (attempts < 3) {
    const { data: exists } = await supabase
      .from('couples')
      .select('invite_code')
      .eq('invite_code', inviteCode)
      .maybeSingle()
    if (!exists) break
    inviteCode = generateInviteCode()
    attempts++
  }
  
  // 插入 couples 表
  const { data: couple, error } = await supabase
    .from('couples')
    .insert({
      name: name || '我们的小世界',
      start_date: startDate || null,
      invite_code: inviteCode,
      invite_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select('*')
    .single()
  
  if (error) throw new Error(`创建情侣空间失败：${error.message}`)
  
  // 更新自己的 profiles.couple_id（注意 partner_id 还是 null，等TA接受绑定）
  const { error: updateErr } = await supabase
    .from('profiles')
    .update({ couple_id: couple.id })
    .eq('id', state.userId)
  
  if (updateErr) throw new Error(`更新档案失败：${updateErr.message}`)
  
  return { couple, inviteCode }
}

/**
 * 用邀请码加入情侣空间（作为被邀请方）
 */
export async function joinCoupleWithCode(inviteCode: string): Promise<Couple> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.userId) throw new Error('请先登录')
  if (state.isBound) throw new Error('你已经有情侣空间了')
  
  // 查邀请码
  const { data: couple, error } = await supabase
    .from('couples')
    .select('*')
    .eq('invite_code', inviteCode.toUpperCase())
    .maybeSingle()
  
  if (error) throw new Error('邀请码查询失败')
  if (!couple) throw new Error('邀请码无效或已过期')
  
  // 检查邀请码是否过期
  if (couple.invite_expires_at && new Date(couple.invite_expires_at) < new Date()) {
    throw new Error('邀请码已过期，请让TA重新生成')
  }
  
  // 查发起方的 profile id
  const { data: founder, error: founderErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('couple_id', couple.id)
    .is('partner_id', null)   // partner_id 还是 null 说明是第一方（发起方）
    .maybeSingle()
  
  if (founderErr || !founder) throw new Error('邀请码无效，请让TA重新生成')
  
  // 更新双方：互相设 partner_id，清空邀请码（让邀请码失效）
  const { error: updateErr1 } = await supabase
    .from('profiles')
    .update({ partner_id: state.userId, couple_id: couple.id })
    .eq('id', founder.id)
  
  if (updateErr1) throw new Error('绑定失败')
  
  const { error: updateErr2 } = await supabase
    .from('profiles')
    .update({ partner_id: founder.id, couple_id: couple.id })
    .eq('id', state.userId)
  
  if (updateErr2) throw new Error('绑定失败')
  
  // 清空邀请码，让它不能重复用
  await supabase
    .from('couples')
    .update({ invite_code: null, invite_expires_at: null })
    .eq('id', couple.id)
  
  return couple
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
