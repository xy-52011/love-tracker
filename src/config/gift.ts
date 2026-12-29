/**
 * 一周年礼物页配置（改这里就能调整礼物清单、文案、视频路径）
 */
import type { GiftPrize } from '@/types'

export const GIFT = {
  /** 抽奖记录在后端的主键：同一个 id 只有一次抽奖机会 */
  id: 'our-year-2026',
  /** 视频与封面（放在 public/gift/ 下，素材只在本地，不提交到仓库） */
  videoUrl: '/gift/our-year.mp4',
  posterUrl: '/gift/cover.jpg',
  openButton: '开启新年礼物',
  wheelTitle: '新年礼物转盘',
}

/** 转盘上的全部礼物（顺序即转盘上的顺序） */
export const GIFT_PRIZES: GiftPrize[] = [
  { key: 'tumbler', name: '随行杯', emoji: '🥤' },
  { key: 'travel-bag', name: '超轻旅行包', emoji: '🎒' },
  { key: 'wristband', name: '护腕', emoji: '🧤' },
  { key: 'sweater', name: '羊毛衫', emoji: '🧶' },
  { key: 'blind-box', name: '任选盲盒一个', emoji: '🎁', note: '可指定款式' },
  { key: 'calendar', name: '27年解压日历', emoji: '📅' },
  { key: 'slippers', name: '棉鞋', emoji: '🥾' },
  { key: 'free-pick', name: '自选一个', emoji: '✨' },
]

/** 管理码（用于删除抽奖记录），在 .env.local 里配置 VITE_GIFT_ADMIN_CODE；不配置则页面不显示删除入口 */
export const GIFT_ADMIN_CODE = (import.meta.env.VITE_GIFT_ADMIN_CODE as string | undefined)?.trim() || ''
