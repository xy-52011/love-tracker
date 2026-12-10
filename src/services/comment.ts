/**
 * 评论服务 — 日记评论的增删查
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { Comment } from '@/types'

/**
 * 获取某条日记的评论
 */
export async function getComments(memoryId: string): Promise<Comment[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_memory_comments', {
    p_memory_id: memoryId,
  })

  if (error) return []
  return (data || []) as Comment[]
}

/**
 * 发表评论
 */
export async function addComment(memoryId: string, content: string): Promise<Comment> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('add_memory_comment', {
    p_memory_id: memoryId,
    p_content: content.trim(),
  })

  if (error) throw new Error(error.message || '评论失败')
  return data as Comment
}

/**
 * 删除评论（只能删自己的）
 */
export async function deleteComment(commentId: string): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { error } = await supabase.rpc('delete_my_comment', {
    p_id: commentId,
  })

  if (error) throw new Error(error.message || '删除失败')
}
