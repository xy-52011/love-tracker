/**
 * 礼物页抽奖服务
 *
 * 后端只存「是否已抽」+ 抽取时间（gift_lottery 表：gift_id、drawn_at 两个字段），
 * 不存任何照片或个人信息。抽中的礼物由抽取时间确定性地推导出来，
 * 所以刷新页面后仍然能显示同一个结果。
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import { GIFT, GIFT_PRIZES } from '@/config/gift'

export interface LotteryState {
  giftId: string
  drawnAt: string
}

function requireSupabase() {
  if (!isSupabaseReady()) {
    throw new Error('Supabase 未配置，无法记录抽奖状态')
  }
  return getSupabase()
}

/** 读取抽奖状态：null 表示还没抽 */
export async function getLotteryState(): Promise<LotteryState | null> {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('gift_lottery')
    .select('gift_id, drawn_at')
    .eq('gift_id', GIFT.id)
    .maybeSingle()

  if (error) throw new Error(error.message)
  return data ? { giftId: data.gift_id, drawnAt: data.drawn_at } : null
}

/** 校验暗号：只有暗号正确才能进入转盘和抽奖（暗号只存 md5，由后端校验） */
export async function unlockLottery(code: string): Promise<boolean> {
  const supabase = requireSupabase()
  const { data, error } = await supabase.rpc('gift_lottery_unlock', { p_code: code })

  if (error) throw new Error(error.message)
  return data === true
}

/** 抽奖：暗号正确才会写入，后端只会写入一次，重复调用返回已有记录（防刷新重置） */
export async function drawLottery(code: string): Promise<LotteryState> {
  const supabase = requireSupabase()
  const { data, error } = await supabase.rpc('gift_lottery_draw', { p_gift_id: GIFT.id, p_code: code })

  if (error) throw new Error(error.message)
  return { giftId: data.gift_id, drawnAt: data.drawn_at }
}

/** 删除抽奖记录（需要管理码），删除后可以重新抽一次 */
export async function resetLottery(code: string): Promise<void> {
  const supabase = requireSupabase()
  const { error } = await supabase.rpc('gift_lottery_reset', { p_gift_id: GIFT.id, p_code: code })

  if (error) throw new Error(error.message)
}

/** 由抽取时间推导抽中的礼物下标（FNV-1a 哈希，同一个时间永远得到同一个结果） */
export function prizeIndexFromDrawnAt(drawnAt: string): number {
  let hash = 2166136261
  for (let i = 0; i < drawnAt.length; i++) {
    hash ^= drawnAt.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0) % GIFT_PRIZES.length
}

/** 导出抽奖记录为 JSON 文件 */
export function exportLotteryRecord(state: LotteryState | null): void {
  const record = {
    giftId: GIFT.id,
    drawn: state !== null,
    drawnAt: state?.drawnAt ?? null,
    prize: state ? GIFT_PRIZES[prizeIndexFromDrawnAt(state.drawnAt)] : null,
    exportedAt: new Date().toISOString(),
    note: '后端只存储 gift_id 与 drawn_at 两个字段，不含任何照片或个人信息',
  }
  const blob = new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `gift-lottery-${GIFT.id}.json`
  link.click()
  URL.revokeObjectURL(url)
}
