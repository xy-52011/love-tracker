/**
 * 全局类型定义
 * 换Agent时，只需要看这个文件就知道所有表结构
 */

// ==================== Supabase 数据库表结构 ====================

/** 用户档案（profiles 表） */
export interface Profile {
  id: string              // uuid，对应 auth.users.id
  nickname: string | null
  avatar_url: string | null
  partner_id: string | null   // 另一半的 profile id
  couple_id: string | null    // 所属情侣档案 id
  created_at: string
  updated_at: string
}

/** 情侣档案（couples 表） */
export interface Couple {
  id: string
  name: string
  start_date: string | null      // 在一起的日期 YYYY-MM-DD
  invite_code: string | null     // 6位邀请码
  invite_expires_at: string | null
  // 背景图双轨存储
  background_file_id: string | null    // 原始 Storage file_id（变更检测用）
  background_temp_url: string | null   // 渲染用临时链接（前端缓存）
  background_updated_by: string | null
  background_updated_at: string | null
  created_at: string
}

/** 日记/记忆（memories 表） */
export interface Memory {
  id: string
  couple_id: string
  author_id: string
  content: string
  media_url: string[] | null
  mood: string | null           // happy/sweet/miss/sad/...
  visibility: 'shared' | 'private'
  created_at: string
}

// ==================== 业务逻辑辅助类型 ====================

/** 背景图设置（前端状态） */
export interface BackgroundSettings {
  fileId: string
  tempUrl: string | null
  blur: number          // 0-20px 模糊
  opacity: number       // 0-1 透明度
  syncToPartner: boolean // 是否同步给TA
}

/** 登录后的会话状态 */
export interface AuthState {
  userId: string | null
  nickname: string | null
  coupleId: string | null
  isBound: boolean      // 是否已绑定情侣
}

/** Supabase session 存储格式 */
export interface Session {
  access_token: string
  refresh_token: string
  expires_at?: number
}

/** 全屏公告（announcements 表） */
export interface Announcement {
  id: string
  title: string
  content: string
  active: boolean
  created_at: string
  updated_at: string
}

/** 管理员统计看板数据 */
export interface AdminStats {
  couples: number
  users: number
  memories: number
  announcements: number
}

/** 聊天消息（messages 表） */
export interface Message {
  id: string
  couple_id: string
  sender_id: string
  content: string
  created_at: string
}

/** 日记评论（comments 表） */
export interface Comment {
  id: string
  memory_id: string
  couple_id: string
  author_id: string
  content: string
  created_at: string
}

/** 自定义倒计时事件（countdowns 表） */
export interface Countdown {
  id: string
  couple_id: string
  created_by: string
  title: string
  target_date: string  // YYYY-MM-DD
  emoji: string
  is_recurring: boolean
  created_at: string
}

/** TA 的位置信息 */
export interface PartnerLocation {
  city: string | null
  lat: number | null
  lng: number | null
  updated_at: string | null
}

/** 一周年礼物转盘上的礼物（前端配置，不存后端） */
export interface GiftPrize {
  key: string
  name: string
  emoji: string
  note?: string
}
