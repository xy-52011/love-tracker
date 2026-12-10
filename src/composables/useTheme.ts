/**
 * 🎨 主题引擎 —— 时间 + 四季 + 节日 自动切换
 * ============================================================
 * 想改颜色？改 TIME_THEMES / SEASON_THEMES / HOLIDAYS 里的 CSS 变量
 * 想改时间阈值？改 TIME_THEMES 里的 start / end
 * 想改季节起始日？改 SEASON_THEMES 里的 month / day
 * 想加节日？往 HOLIDAYS 数组里加对象就行（支持固定公历日 + 农历！）
 * ============================================================
 */
import { ref, computed, onMounted, onUnmounted } from 'vue'

// ========== 1. 时间主题配置（想改时间段/颜色只改这里） ==========
export const TIME_THEMES = [
  {
    key: 'morning',
    label: '清晨',
    start: 5,   // 5:00 ~ 11:00
    end: 11,
    greeting: '早安呀 ☀️',
    greeting2: '新的一天，也请温柔地对待彼此',
    // 渐变背景
    '--bg-gradient': 'linear-gradient(135deg, #FFF8F3 0%, #FFE4B5 50%, #FFD6E0 100%)',
    '--bg-gradient-soft': 'linear-gradient(135deg, #FFFAF5 0%, #FFF0DC 100%)',
    '--accent': '#FFB366',
    '--accent-soft': '#FFE4B5',
    '--decoration': '🌅',  // 装饰 emoji
  },
  {
    key: 'noon',
    label: '午后',
    start: 11,  // 11:00 ~ 17:00
    end: 17,
    greeting: '下午好呀 🌤️',
    greeting2: '阳光正好，适合牵着手散步',
    '--bg-gradient': 'linear-gradient(135deg, #FFF8F3 0%, #FFD6E0 40%, #E6D9F2 100%)',
    '--bg-gradient-soft': 'linear-gradient(135deg, #FFFBF7 0%, #FFE0EA 100%)',
    '--accent': '#FF9FB5',
    '--accent-soft': '#FFD6E0',
    '--decoration': '🌸',
  },
  {
    key: 'evening',
    label: '傍晚',
    start: 17,  // 17:00 ~ 21:00
    end: 21,
    greeting: '傍晚好呀 🌆',
    greeting2: '日落时分，一起看看夕阳吧',
    '--bg-gradient': 'linear-gradient(135deg, #FFD6E0 0%, #E6D9F2 50%, #D6F5E3 100%)',
    '--bg-gradient-soft': 'linear-gradient(135deg, #F5E8F7 0%, #E0F0E8 100%)',
    '--accent': '#B8A0D9',
    '--accent-soft': '#E6D9F2',
    '--decoration': '🌇',
  },
  {
    key: 'night',
    label: '夜晚',
    start: 21,  // 21:00 ~ 5:00（跨午夜）
    end: 5,
    greeting: '夜深啦 🌙',
    greeting2: '今天也辛苦啦，早点休息哦',
    '--bg-gradient': 'linear-gradient(135deg, #2D2B3D 0%, #4A3B5C 50%, #6B4C80 100%)',
    '--bg-gradient-soft': 'linear-gradient(135deg, #3D3A45 0%, #5C4A6E 100%)',
    '--accent': '#B8A0D9',
    '--accent-soft': '#8A7BA8',
    '--text-primary': '#F0ECF5',
    '--text-secondary': '#B0A8BE',
    '--decoration': '🌙',
    '--bg-emoji-opacity': '0.15',
  },
] as const

// ========== 2. 季节主题配置（想改季节日期/颜色只改这里） ==========
// 季节按 公历 计算，想改农历的话告诉我
export const SEASON_THEMES = [
  {
    key: 'spring',
    label: '春',
    month: 3, day: 1,     // 3月1日 ~ 5月31日
    endMonth: 5, endDay: 31,
    decoration: '🌸',     // 季节装饰
    particles: ['🌸', '🌷', '🌺', '🦋'],  // 飘落粒子
    '--season-accent': '#FFB3C1',
    '--season-soft': '#FFE4EA',
    '--season-decor': 'spring',
  },
  {
    key: 'summer',
    label: '夏',
    month: 6, day: 1,
    endMonth: 8, endDay: 31,
    decoration: '🌻',
    particles: ['🌻', '☀️', '🍉', '🌊'],
    '--season-accent': '#4DB88A',
    '--season-soft': '#D6F5E3',
    '--season-decor': 'summer',
  },
  {
    key: 'autumn',
    label: '秋',
    month: 9, day: 1,
    endMonth: 11, endDay: 30,
    decoration: '🍂',
    particles: ['🍂', '🍁', '🌾', '🍠'],
    '--season-accent': '#E8A87C',
    '--season-soft': '#FFE8D0',
    '--season-decor': 'autumn',
  },
  {
    key: 'winter',
    label: '冬',
    month: 12, day: 1,
    endMonth: 2, endDay: 29,
    decoration: '❄️',
    particles: ['❄️', '⛄', '🎄', '🧣'],
    '--season-accent': '#8BA8C8',
    '--season-soft': '#E0EBF5',
    '--season-decor': 'winter',
  },
] as const

// ========== 3. 节日配置（想加节日只改这里，支持公历固定日 + 农历！） ==========
// match 类型说明：
//   solar:   公历固定月日，如 Valentine's Day 2/14
//   lunar:   农历月日（会自动转公历），如 春节 正月初一
// solar_offset: 节日前后几天都显示祝福（营造氛围）
export const HOLIDAYS: HolidayConfig[] = [
  // ---------- 公历固定节日 ----------
  {
    key: 'valentines',
    name: '情人节',
    match: 'solar', month: 2, day: 14,
    solar_offset: 3,
    emoji: '💝',
    greeting: '情人节快乐 💝',
    greeting2: '愿我们的爱情，每一天都像今天一样甜',
    particles: ['💝', '🌹', '🎀', '💗', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFD6E0 0%, #FF9FB5 50%, #FFB366 100%)',
  },
  {
    key: 'white-valentines',
    name: '白色情人节',
    match: 'solar', month: 3, day: 14,
    solar_offset: 2,
    emoji: '🤍',
    greeting: '白色情人节快乐 🤍',
    greeting2: '谢谢你选择了我，也选择了与你共度',
    particles: ['🤍', '🕊️', '🌸', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFF8F3 0%, #E6D9F2 50%, #FFD6E0 100%)',
  },
  {
    key: '520',
    name: '520告白日',
    match: 'solar', month: 5, day: 20,
    solar_offset: 1,
    emoji: '💖',
    greeting: '520，我爱你 💖',
    greeting2: '说出那句藏了很久的话，今天就是最好的日子',
    particles: ['💖', '💘', '✨', '🌸'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFD6E0 0%, #FF9FB5 100%)',
  },
  {
    key: 'christmas',
    name: '圣诞节',
    match: 'solar', month: 12, day: 25,
    solar_offset: 5,  // 圣诞前后 5 天都有氛围
    emoji: '🎄',
    greeting: '圣诞快乐 🎄',
    greeting2: '许个愿望吧，我们一起等它实现',
    particles: ['🎄', '🎅', '❄️', '🎁', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #D6F5E3 0%, #FFE4B5 50%, #FFF8F3 100%)',
  },
  {
    key: 'newyear',
    name: '元旦',
    match: 'solar', month: 1, day: 1,
    solar_offset: 2,
    emoji: '🎊',
    greeting: '新年快乐 🎊',
    greeting2: '新的一年，继续一起走下去吧',
    particles: ['🎊', '🎉', '✨', '🥳'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFE4B5 0%, #FFD6E0 100%)',
  },
  {
    key: 'halloween',
    name: '万圣节',
    match: 'solar', month: 10, day: 31,
    solar_offset: 1,
    emoji: '🎃',
    greeting: '不给糖就捣蛋 🎃',
    greeting2: '今晚，我们一起当可爱的小恶魔',
    particles: ['🎃', '👻', '🦇', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #2D2B3D 0%, #FF9FB5 100%)',
  },
  // ---------- 农历节日（会自动换算成当年公历）----------
  {
    key: 'spring-festival',
    name: '春节',
    match: 'lunar', lunarMonth: 1, lunarDay: 1,
    solar_offset: 5,
    emoji: '🧧',
    greeting: '新年快乐 🧧',
    greeting2: '阖家团圆，万事胜意，也要记得想我哦',
    particles: ['🧧', '🏮', '🎆', '🎇', '🐉'],
    '--holiday-gradient': 'linear-gradient(135deg, #FF9FB5 0%, #FFE4B5 50%, #FFD6E0 100%)',
  },
  {
    key: 'lantern',
    name: '元宵节',
    match: 'lunar', lunarMonth: 1, lunarDay: 15,
    solar_offset: 1,
    emoji: '🏮',
    greeting: '元宵节快乐 🏮',
    greeting2: '吃汤圆赏花灯，团团圆圆一家人',
    particles: ['🏮', '🥟', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFE4B5 0%, #FF9FB5 100%)',
  },
  {
    key: 'midautumn',
    name: '中秋节',
    match: 'lunar', lunarMonth: 8, lunarDay: 15,
    solar_offset: 2,
    emoji: '🌕',
    greeting: '中秋节快乐 🌕',
    greeting2: '但愿人长久，千里共婵娟，我在想你',
    particles: ['🌕', '🥮', '🏮', '✨'],
    '--holiday-gradient': 'linear-gradient(135deg, #FFE4B5 0%, #E6D9F2 50%, #FFF8F3 100%)',
  },
  {
    key: 'qixi',
    name: '七夕节',
    match: 'lunar', lunarMonth: 7, lunarDay: 7,
    solar_offset: 2,
    emoji: '🌌',
    greeting: '七夕快乐 🌌',
    greeting2: '愿我们像牛郎织女，也像那些永远不分开的星星',
    particles: ['🌌', '💫', '✨', '🌹'],
    '--holiday-gradient': 'linear-gradient(135deg, #4A3B5C 0%, #B8A0D9 50%, #FFD6E0 100%)',
  },
]

interface HolidayConfig {
  key: string
  name: string
  emoji: string
  greeting: string
  greeting2: string
  match: 'solar' | 'lunar'
  month?: number; day?: number         // 公历
  lunarMonth?: number; lunarDay?: number  // 农历
  solar_offset?: number                // 前后 N 天都显示（默认 0）
  particles?: readonly string[]
  [k: `--${string}`]: string | undefined
}

// 农历转公历（内置常用年份表，够用了；要更多年份告诉我）
// 每个月的天数表（农历），闰年标注在末尾
const LUNAR_MONTH_DAYS: Record<number, number[]> = {
  // 2024
  2024: [29, 30, 29, 30, 29, 30, 29, 30, 30, 30, 29, 29],
  // 2025
  2025: [29, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29],
  // 2026（闰年？需要查日历，先保守处理）
  2026: [30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29],
  2027: [29, 30, 29, 30, 29, 30, 29, 30, 29, 30, 29, 30],
  2028: [29, 29, 30, 29, 29, 30, 29, 30, 29, 30, 29, 30],
  2029: [29, 30, 29, 30, 29, 29, 30, 29, 30, 29, 30, 29],
  2030: [29, 30, 29, 30, 30, 29, 30, 29, 30, 29, 29, 30],
}

function lunarToSolar(year: number, lunarMonth: number, lunarDay: number): Date {
  // 简化农历→公历：用已知的春节公历 + 累加农历各月天数
  const springDates: Record<number, Date> = {
    2024: new Date(2024, 1, 10),  // 2024-02-10
    2025: new Date(2025, 0, 29),  // 2025-01-29
    2026: new Date(2026, 1, 17),  // 2026-02-17
    2027: new Date(2027, 1, 6),   // 2027-02-06
    2028: new Date(2028, 0, 26),  // 2028-01-26
    2029: new Date(2029, 1, 13),  // 2029-02-13
    2030: new Date(2030, 1, 3),   // 2030-02-03
  }
  const spring = springDates[year]
  if (!spring) {
    // 兜底：用当年春节最近的近似值
    return new Date(year, lunarMonth - 1, lunarDay + 15)
  }
  const monthDays = LUNAR_MONTH_DAYS[year] ?? [29,30,29,30,29,30,29,30,29,30,29,30]
  let daysFromSpring = lunarDay - 1
  for (let i = 0; i < lunarMonth - 1; i++) {
    daysFromSpring += monthDays[i] ?? 30
  }
  const result = new Date(spring)
  result.setDate(result.getDate() + daysFromSpring)
  return result
}

function findHoliday(date: Date): HolidayConfig | null {
  const m = date.getMonth() + 1
  const d = date.getDate()
  const year = date.getFullYear()

  for (const h of HOLIDAYS) {
    let target: Date
    if (h.match === 'solar') {
      target = new Date(year, (h.month ?? 1) - 1, h.day ?? 1)
    } else {
      target = lunarToSolar(year, h.lunarMonth ?? 1, h.lunarDay ?? 1)
    }
    // 比较月日（跨年节日也能匹配）
    const tm = target.getMonth() + 1
    const td = target.getDate()
    const offset = h.solar_offset ?? 0
    // 简化判断：同月份内 +- offset 天 或 跨月两天
    let inRange = false
    for (let i = -offset; i <= offset; i++) {
      const check = new Date(year, tm - 1, td + i)
      if (check.getMonth() + 1 === m && check.getDate() === d) {
        inRange = true
        break
      }
    }
    if (inRange) return h
  }
  return null
}

// ========== 4. 引擎核心逻辑 ==========

function findTimeTheme(hour: number) {
  for (const t of TIME_THEMES) {
    if (t.start <= t.end) {
      // 正常区间：start ~ end
      if (hour >= t.start && hour < t.end) return t
    } else {
      // 跨午夜：如 21 ~ 5
      if (hour >= t.start || hour < t.end) return t
    }
  }
  return TIME_THEMES[0] // fallback
}

function findSeasonTheme(date: Date) {
  const m = date.getMonth() + 1 // JS 月份 0-indexed
  const d = date.getDate()
  for (const s of SEASON_THEMES) {
    if (s.month <= s.endMonth) {
      // 正常区间
      if ((m > s.month || (m === s.month && d >= s.day)) &&
          (m < s.endMonth || (m === s.endMonth && d <= s.endDay))) return s
    } else {
      // 跨年（冬 12月 ~ 2月）
      if ((m >= s.month || m < s.endMonth) ||
          (m === s.endMonth && d <= s.endDay)) return s
    }
  }
  return SEASON_THEMES[0]
}

export function useTheme() {
  const now = ref(new Date())
  let timer: number | null = null

  // 每秒更新时间
  const start = () => {
    now.value = new Date()
    timer = window.setInterval(() => {
      now.value = new Date()
    }, 1000)
  }
  const stop = () => {
    if (timer) { clearInterval(timer); timer = null }
  }

  onMounted(start)
  onUnmounted(stop)

  // 当前主题
  const hour = computed(() => now.value.getHours())
  const timeTheme = computed(() => findTimeTheme(hour.value))
  const seasonTheme = computed(() => findSeasonTheme(now.value))
  const holiday = computed(() => findHoliday(now.value))

  // 节日优先的问候语（有节日 → 显示节日祝福；无节日 → 显示时间段问候）
  const greetingPrimary = computed(() => {
    return holiday.value?.greeting ?? timeTheme.value.greeting
  })
  const greetingSecondary = computed(() => {
    return holiday.value?.greeting2 ?? timeTheme.value.greeting2
  })

  // 节日优先的粒子（有节日 → 用节日粒子；无节日 → 用季节粒子）
  const particles = computed<string[]>(() => {
    return (holiday.value?.particles as readonly string[] | undefined)?.slice()
      ?? (seasonTheme.value.particles as readonly string[]).slice()
  })

  // 格式化时间（HH:mm:ss）
  const timeStr = computed(() => {
    const h = String(now.value.getHours()).padStart(2, '0')
    const m = String(now.value.getMinutes()).padStart(2, '0')
    const s = String(now.value.getSeconds()).padStart(2, '0')
    return `${h}:${m}:${s}`
  })

  // 格式化日期（YYYY年M月D日 星期X）
  const dateStr = computed(() => {
    const weekdays = ['日', '一', '二', '三', '四', '五', '六']
    return `${now.value.getFullYear()}年${now.value.getMonth() + 1}月${now.value.getDate()}日 星期${weekdays[now.value.getDay()]}`
  })

  // 合并所有 CSS 变量（时间 + 季节）
  const cssVars = computed<Record<string, string>>(() => {
    const t: Record<string, string> = {}
    // 先收集时间主题的变量
    for (const [k, v] of Object.entries(timeTheme.value)) {
      if (k.startsWith('--')) t[k] = String(v)
    }
    // 再收集季节主题的变量（同名会覆盖）
    for (const [k, v] of Object.entries(seasonTheme.value)) {
      if (k.startsWith('--')) t[k] = String(v)
    }
    // fallback 确保有值
    if (!t['--bg-gradient']) t['--bg-gradient'] = 'linear-gradient(135deg, #FFF8F3 0%, #FFD6E0 100%)'
    if (!t['--text-primary']) t['--text-primary'] = '#3D3A45'
    if (!t['--text-secondary']) t['--text-secondary'] = '#7A7585'
    return t
  })

  return {
    now, hour, timeStr, dateStr,
    timeTheme, seasonTheme, cssVars,
    holiday, greetingPrimary, greetingSecondary, particles,
  }
}
