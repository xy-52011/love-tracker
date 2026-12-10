/**
 * 聊天服务 — 消息发送、拉取、实时监听
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { Message } from '@/types'

/**
 * 发送消息
 */
export async function sendMessage(content: string): Promise<Message> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('send_my_message', {
    p_content: content.trim(),
  })

  if (error) throw new Error(error.message || '发送失败')
  return data as Message
}

/**
 * 获取聊天记录（最近 200 条，按时间正序）
 */
export async function getMessages(): Promise<Message[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_my_messages')

  if (error) return []
  return (data || []) as Message[]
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
