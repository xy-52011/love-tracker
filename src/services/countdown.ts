/**
 * 倒计时服务 — 自定义事件倒计时的增删查
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { Countdown } from '@/types'

/**
 * 获取所有倒计时事件
 */
export async function getCountdowns(): Promise<Countdown[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_my_countdowns')

  if (error) return []
  return (data || []) as Countdown[]
}

/**
 * 添加倒计时事件
 */
export async function addCountdown(params: {
  title: string
  target_date: string
  emoji?: string
  is_recurring?: boolean
}): Promise<Countdown> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('add_countdown', {
    p_title: params.title.trim(),
    p_target_date: params.target_date,
    p_emoji: params.emoji || '💕',
    p_is_recurring: params.is_recurring || false,
  })

  if (error) throw new Error(error.message || '添加失败')
  return data as Countdown
}

/**
 * 删除倒计时事件
 */
export async function deleteCountdown(id: string): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { error } = await supabase.rpc('delete_countdown', { p_id: id })

  if (error) throw new Error(error.message || '删除失败')
}

/**
 * 计算距离目标日期的天数
 * 正数 = 还有 N 天，负数 = 已过 N 天，0 = 就是今天
 */
export function daysUntil(targetDate: string): number {
  const target = new Date(targetDate + 'T00:00:00')
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const diff = target.getTime() - now.getTime()
  return Math.round(diff / (1000 * 60 * 60 * 24))
}

/**
 * 计算下一个重复日期（如果已过，自动推到明年）
 */
export function nextOccurrence(targetDate: string, isRecurring: boolean): string {
  if (!isRecurring) return targetDate
  const days = daysUntil(targetDate)
  if (days >= 0) return targetDate

  const target = new Date(targetDate + 'T00:00:00')
  const now = new Date()
  // 推到明年（或下一次）
  while (target < now) {
    target.setFullYear(target.getFullYear() + 1)
  }
  return target.toISOString().split('T')[0]
}
