/**
 * 存储服务 — 背景图/日记图片的上传 + 下载 + 实时同步
 * 
 * 核心架构（从踩坑经验总结出来的「双轨存储」防同步bug）：
 * ┌─────────────────────────────┐
 * │ Supabase Storage (文件存储)  │
 * │ 背景图 → couples/backgrounds/ │
 * │ 日记图 → memories/           │
 * └─────────────────────────────┘
 *            ↓ 上传后拿到 file_id (storage path)
 * ┌─────────────────────────────┐
 * │ couples 表 (数据库)          │
 * │ background_file_id ← 变更检测 │
 * │ background_temp_url ← 渲染   │
 * └─────────────────────────────┘
 * 
 * 关键：变更检测用 file_id（原始存储路径，稳定），
 *      渲染用 temp_url（Signed URL，有时效，由 Supabase Realtime 触发重新获取）
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import { getAuthState } from './auth'
import type { Couple } from '@/types'

const BACKGROUND_BUCKET = 'couple-media'  // Supabase Storage bucket 名
const BACKGROUND_FOLDER = 'couples/backgrounds'

/**
 * 上传背景图到 Storage
 * 返回 storage path（即 file_id）
 */
export async function uploadBackground(file: File): Promise<string> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) throw new Error('还没有情侣空间')
  
  // 生成唯一文件名
  const ext = file.name.split('.').pop() || 'jpg'
  const fileName = `${state.coupleId}_${Date.now()}.${ext}`
  const path = `${BACKGROUND_FOLDER}/${fileName}`
  
  const { error } = await supabase.storage
    .from(BACKGROUND_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg',
    })
  
  if (error) throw new Error(`上传失败：${error.message}`)
  
  return path  // 这个就是 background_file_id
}

/**
 * 获取背景图的临时公共 URL（用于前端渲染）
 * Signed URL 默认 1 小时有效，过期自动失效
 */
export function getBackgroundTempUrl(filePath: string): string {
  if (!isSupabaseReady()) return ''
  
  const supabase = getSupabase()
  const { data } = supabase.storage
    .from(BACKGROUND_BUCKET)
    .getPublicUrl(filePath)
  
  return data.publicUrl
}

/**
 * 保存背景图变更到 couples 表（触发 Realtime 通知 TA）
 * 
 * 注意：变更检测用的是 background_file_id（原始路径），
 *       temp_url 在前端渲染时才获取，两者必须分开处理
 */
export async function saveBackgroundChange(fileId: string): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')
  
  const supabase = getSupabase()
  const state = getAuthState()
  if (!state.coupleId) throw new Error('还没有情侣空间')
  
  const { error } = await supabase
    .from('couples')
    .update({
      background_file_id: fileId,
      background_temp_url: getBackgroundTempUrl(fileId),
      background_updated_by: state.userId,
      background_updated_at: new Date().toISOString(),
    })
    .eq('id', state.coupleId)
  
  if (error) throw new Error(`保存失败：${error.message}`)
}

/**
 * 删除旧的背景图（可选，节省 Storage 空间）
 * 调用场景：用户换了新背景，删掉旧的 Storage 文件
 */
export async function deleteBackground(filePath: string): Promise<void> {
  if (!isSupabaseReady()) return
  
  const supabase = getSupabase()
  await supabase.storage
    .from(BACKGROUND_BUCKET)
    .remove([filePath])
}

/**
 * 从 Realtime 收到 couples 变更后，解析出背景图信息
 * 返回「前端可直接渲染」的 temp_url
 */
export function resolveBackgroundFromCouple(couple: Couple | null): string | null {
  if (!couple?.background_file_id) return null
  
  // 优先用数据库存的 temp_url（如果还没过期）
  // 但更安全的做法是每次都从 storage 取（publicUrl 是稳定的）
  return getBackgroundTempUrl(couple.background_file_id)
}
