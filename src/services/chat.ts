/**
 * 聊天服务 — 消息发送、拉取、实时监听
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import { getAuthState } from './auth'
import type { Message } from '@/types'

/**
 * 发送消息
 */
export async function sendMessage(content: string): Promise<Message> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) throw new Error('还没有情侣空间')
  if (!state.userId) throw new Error('请先登录')

  const { data, error } = await supabase
    .from('messages')
    .insert({
      couple_id: state.coupleId,
      sender_id: state.userId,
      content: content.trim(),
    })
    .select('*')
    .single()

  if (error) throw new Error(error.message || '发送失败')
  return data as Message
}

/**
 * 获取聊天记录（最近 200 条，按时间正序）
 */
export async function getMessages(): Promise<Message[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) return []

  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('couple_id', state.coupleId)
    .order('created_at', { ascending: true })
    .limit(200)

  if (error) return []
  return data || []
}

/**
 * 实时监听新消息
 */
export function subscribeToMessages(coupleId: string, onChange: (msg: Message) => void): () => void {
  if (!isSupabaseReady()) return () => {}

  const supabase = getSupabase()
  const channel = supabase
    .channel(`messages-${coupleId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages', filter: `couple_id=eq.${coupleId}` },
      (payload) => {
        onChange(payload.new as Message)
      }
    )
    .subscribe()

  return () => channel.unsubscribe()
}
