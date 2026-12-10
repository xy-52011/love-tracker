/**
 * 日记/记忆服务 — 私人日记 + 共同记忆 的 CRUD
 * 
 * visibility 字段：
 * - 'private'  仅自己可见（私人日记）
 * - 'shared'   双人可见（共同记忆）
 * 
 * RLS 规则已在 schema.sql 中配置：
 * - private: 只有 author_id 能读写
 * - shared: 情侣双方都能读，只有 author_id 能删
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { Memory } from '@/types'

/** 情绪标签选项（前端用） */
export const MOOD_OPTIONS = [
  { value: 'happy', label: '开心', emoji: '😊' },
  { value: 'sweet', label: '甜蜜', emoji: '🥰' },
  { value: 'miss', label: '想你', emoji: '🥺' },
  { value: 'grateful', label: '感恩', emoji: '🙏' },
  { value: 'touched', label: '感动', emoji: '😭' },
  { value: 'normal', label: '平常', emoji: '😌' },
] as const

/**
 * 创建日记/记忆
 */
export async function createMemory(params: {
  content: string
  visibility: 'private' | 'shared'
  mood?: string
  mediaUrl?: string[]
}): Promise<Memory> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('create_my_memory', {
    p_content: params.content,
    p_visibility: params.visibility,
    p_mood: params.mood || null,
    p_media_url: params.mediaUrl || null,
  })
  
  if (error) throw new Error(`发布失败：${error.message}`)
  return data as Memory
}

/**
 * 获取时间线（自己的所有日记 + TA发的共同记忆）
 * 默认按时间倒序
 */
export async function getTimeline(): Promise<Memory[]> {
  if (!isSupabaseReady()) return []
  
  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_my_timeline')
  
  if (error) {
    console.warn('[diary] getTimeline 失败：', error.message)
    return []
  }
  return (data || []) as Memory[]
}

/**
 * 获取我的私人日记（filter visibility=private AND author_id=me）
 */
export async function getMyPrivateDiary(): Promise<Memory[]> {
  if (!isSupabaseReady()) return []
  
  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_my_private_diary')
  
  if (error) return []
  return (data || []) as Memory[]
}

/**
 * 删除日记（只能删自己发的）
 */
export async function deleteMemory(memoryId: string): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const { error } = await supabase.rpc('delete_my_memory', { p_id: memoryId })
  
  if (error) throw new Error(`删除失败：${error.message}`)
}

/**
 * 实时监听新日记（时间线有新内容时自动刷新）
 */
export function subscribeToMemories(coupleId: string, onChange: (memory: Memory) => void): () => void {
  if (!isSupabaseReady()) return () => {}
  
  const supabase = getSupabase()
  const channel = supabase
    .channel(`memories-${coupleId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'memories', filter: `couple_id=eq.${coupleId}` },
      (payload) => {
        onChange(payload.new as Memory)
      }
    )
    .subscribe()
  
  return () => channel.unsubscribe()
}
