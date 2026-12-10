/**
 * 管理员服务 — 权限判断、统计看板、公告 CRUD
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import { getAuthState } from './auth'
import type { Announcement, AdminStats } from '@/types'

/**
 * 判断当前用户是否为管理员
 * 读 profiles 表的 is_admin 字段
 */
export async function isAdmin(): Promise<boolean> {
  if (!isSupabaseReady()) return false
  const state = getAuthState()
  if (!state.userId) return false

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select('is_admin')
    .eq('id', state.userId)
    .single()

  if (error || !data) return false
  return data.is_admin === true
}

/**
 * 获取管理员统计看板数据
 */
export async function getStats(): Promise<AdminStats> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_admin_stats')
  if (error) throw new Error(error.message || '获取统计失败')
  return data as AdminStats
}

/**
 * 获取所有公告（按时间倒序）
 */
export async function getAnnouncements(): Promise<Announcement[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) return []
  return data || []
}

/**
 * 获取当前生效的公告（active = true，按时间倒序）
 * 用于全屏公告展示
 */
export async function getActiveAnnouncements(): Promise<Announcement[]> {
  if (!isSupabaseReady()) return []

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('announcements')
    .select('*')
    .eq('active', true)
    .order('created_at', { ascending: false })

  if (error) return []
  return data || []
}

/**
 * 发布公告
 */
export async function createAnnouncement(title: string, content: string): Promise<Announcement> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('announcements')
    .insert({ title, content, active: true })
    .select('*')
    .single()

  if (error) throw new Error(error.message || '发布失败')
  return data as Announcement
}

/**
 * 更新公告（标题/内容/是否生效）
 */
export async function updateAnnouncement(id: string, patch: Partial<Pick<Announcement, 'title' | 'content' | 'active'>>): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { error } = await supabase
    .from('announcements')
    .update(patch)
    .eq('id', id)

  if (error) throw new Error(error.message || '更新失败')
}

/**
 * 删除公告
 */
export async function deleteAnnouncement(id: string): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { error } = await supabase
    .from('announcements')
    .delete()
    .eq('id', id)

  if (error) throw new Error(error.message || '删除失败')
}
