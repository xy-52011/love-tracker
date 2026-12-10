/**
 * 定位服务 — 获取自己位置 + 查询 TA 的位置
 *
 * 隐私原则（项目约定）：
 * - 只存储城市名称，不存储精确坐标
 * - 用户主动点击"分享位置"才会更新
 * - 对方只能看到城市名，看不到精确位置
 */
import { getSupabase, isSupabaseReady } from '@/lib/supabase'
import type { PartnerLocation } from '@/types'

/**
 * 获取当前城市名（浏览器 Geolocation + 免费逆地理编码）
 */
export async function getCurrentCity(): Promise<{ city: string; lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('浏览器不支持定位'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        try {
          // 用免费的 BigDataCloud 逆地理编码（无需 API key）
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`
          )
          const data = await res.json()
          const city = data.city || data.locality || data.principalSubdivision || '未知城市'
          resolve({ city, lat: latitude, lng: longitude })
        } catch {
          // 逆地理编码失败，只给坐标
          resolve({ city: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`, lat: latitude, lng: longitude })
        }
      },
      (err) => {
        reject(new Error(err.message || '定位失败'))
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    )
  })
}

/**
 * 保存自己的位置到云端
 */
export async function updateMyLocation(city: string, lat?: number, lng?: number): Promise<void> {
  if (!isSupabaseReady()) throw new Error('请先配置 Supabase')

  const supabase = getSupabase()
  const { error } = await supabase.rpc('update_my_location', {
    p_city: city,
    p_lat: lat ?? null,
    p_lng: lng ?? null,
  })

  if (error) throw new Error(error.message || '保存位置失败')
}

/**
 * 获取 TA 的位置
 */
export async function getPartnerLocation(): Promise<PartnerLocation | null> {
  if (!isSupabaseReady()) return null

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_partner_location')

  if (error || !data) return null
  return data as PartnerLocation
}
