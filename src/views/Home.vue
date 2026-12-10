<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Heart, Calendar, Settings, PenLine, Clock, LogOut, X, Megaphone, MessageCircle, Timer, MapPin, Plus, Trash2 } from 'lucide-vue-next'
import { DEFAULT_BACKGROUND } from '@/config/app'
import { getAuthState, getPartnerProfile, refreshProfile, logout } from '@/services/auth'
import { getMyCouple, updateCouple, subscribeToCouple } from '@/services/couple'
import { getTimeline } from '@/services/diary'
import { getCountdowns, addCountdown, deleteCountdown, daysUntil, nextOccurrence } from '@/services/countdown'
import { getCurrentCity, updateMyLocation, getPartnerLocation } from '@/services/location'
import type { Couple, Memory, Profile, Countdown, PartnerLocation } from '@/types'

const router = useRouter()

const loading = ref(true)
const couple = ref<Couple | null>(null)
const partner = ref<Profile | null>(null)
const memories = ref<Memory[]>([])
const showSettings = ref(false)
const error = ref('')

let unsubscribeCouple: (() => void) | null = null

const myUserId = computed(() => getAuthState().userId)
const myNickname = computed(() => getAuthState().nickname || '我')
const coupleName = computed(() => couple.value?.name || '我们的小世界')

// 在一起多少天
const daysTogether = computed(() => {
  if (!couple.value?.start_date) return null
  const start = new Date(couple.value.start_date + 'T00:00:00')
  const diff = Date.now() - start.getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)))
})

const backgroundStyle = computed(() => {
  return { background: DEFAULT_BACKGROUND.cssGradient }
})

function authorName(m: Memory) {
  return m.author_id === myUserId.value ? myNickname.value : (partner.value?.nickname || 'TA')
}

const MOOD_EMOJI: Record<string, string> = {
  happy: '😊', sweet: '🥰', miss: '🥺', grateful: '🙏', touched: '😭', normal: '😌',
}

async function loadAll() {
  await refreshProfile()
  const state = getAuthState()
  if (!state.isBound) {
    router.push('/bind')
    return
  }
  couple.value = await getMyCouple()
  partner.value = await getPartnerProfile()
  memories.value = (await getTimeline()).slice(0, 3)
  await loadCountdowns()
  await loadPartnerLocation()

  if (state.coupleId) {
    unsubscribeCouple = subscribeToCouple(state.coupleId, (updated) => {
      couple.value = updated
    })
  }
  loading.value = false
}

onMounted(loadAll)
onUnmounted(() => { unsubscribeCouple?.() })

// 设置纪念日
const editingDate = ref(false)
const dateInput = ref('')
function openDateEdit() {
  dateInput.value = couple.value?.start_date || ''
  editingDate.value = true
}
async function saveDate() {
  if (!dateInput.value) return
  try {
    await updateCouple({ start_date: dateInput.value })
    if (couple.value) couple.value = { ...couple.value, start_date: dateInput.value }
    editingDate.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : '保存失败'
  }
}

async function handleLogout() {
  await logout()
  router.push('/')
}

// ===== 倒计时 =====
const countdowns = ref<Countdown[]>([])
const showAddCountdown = ref(false)
const cdTitle = ref('')
const cdDate = ref('')
const cdEmoji = ref('💕')
const cdRecurring = ref(false)
const cdSubmitting = ref(false)

const EMOJI_OPTIONS = ['💕', '🎂', '🎄', '🌸', '✈️', '💒', '🎓', '🎉', '🏖️', '🍜', '🎵', '⭐']

async function loadCountdowns() {
  countdowns.value = await getCountdowns()
}

async function submitCountdown() {
  if (cdSubmitting.value) return
  if (!cdTitle.value.trim() || !cdDate.value) return
  cdSubmitting.value = true
  try {
    const cd = await addCountdown({
      title: cdTitle.value.trim(),
      target_date: cdDate.value,
      emoji: cdEmoji.value,
      is_recurring: cdRecurring.value,
    })
    countdowns.value.push(cd)
    showAddCountdown.value = false
    cdTitle.value = ''
    cdDate.value = ''
    cdEmoji.value = '💕'
    cdRecurring.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : '添加失败'
  } finally {
    cdSubmitting.value = false
  }
}

async function removeCountdown(id: string) {
  if (!confirm('确定删除这个倒计时吗？')) return
  try {
    await deleteCountdown(id)
    countdowns.value = countdowns.value.filter((c) => c.id !== id)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败'
  }
}

function countdownDays(cd: Countdown): number {
  return daysUntil(nextOccurrence(cd.target_date, cd.is_recurring))
}

// ===== 定位 =====
const partnerLocation = ref<PartnerLocation | null>(null)
const sharingLocation = ref(false)
const myCity = ref('')

async function loadPartnerLocation() {
  partnerLocation.value = await getPartnerLocation()
}

async function shareMyLocation() {
  if (sharingLocation.value) return
  sharingLocation.value = true
  error.value = ''
  try {
    const loc = await getCurrentCity()
    await updateMyLocation(loc.city, loc.lat, loc.lng)
    myCity.value = loc.city
  } catch (e) {
    error.value = e instanceof Error ? e.message : '定位失败'
  } finally {
    sharingLocation.value = false
  }
}
</script>

<template>
  <div class="min-h-screen relative overflow-hidden" :style="backgroundStyle">
    <!-- 渐变蒙层 -->
    <div class="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-white/60 pointer-events-none" />

    <div v-if="loading" class="relative z-10 flex items-center justify-center min-h-screen">
      <p class="text-text-secondary">加载中...</p>
    </div>

    <div v-else class="relative z-10 px-6 pt-10 pb-28 max-w-md mx-auto">
      <!-- 情侣档案卡片 -->
      <div class="card text-center mb-8 relative">
        <h1 class="text-2xl font-bold mb-4 flex items-center justify-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          <Heart class="w-6 h-6" style="color: var(--accent, #FF9FB5); fill: var(--accent, #FF9FB5)" />
          {{ coupleName }}
          <Heart class="w-6 h-6" style="color: var(--accent, #FF9FB5); fill: var(--accent, #FF9FB5)" />
        </h1>

        <!-- 在一起天数 -->
        <div v-if="!editingDate" class="bg-rose/30 rounded-2xl py-4 px-6 inline-block mb-4">
          <p class="text-sm text-text-secondary mb-1">已经甜了</p>
          <p class="text-4xl font-bold" style="color: var(--accent, #FF9FB5)">
            <template v-if="daysTogether !== null">{{ daysTogether }} <span class="text-lg font-medium">天</span></template>
            <button v-else class="text-lg text-rose-deep underline" @click="openDateEdit">设置纪念日</button>
          </p>
        </div>
        <div v-else class="mb-4 flex flex-col items-center gap-2">
          <input v-model="dateInput" type="date" class="input-warm" />
          <div class="flex gap-2">
            <button class="btn-primary px-4 py-2 text-sm" @click="saveDate">保存</button>
            <button class="btn-ghost px-4 py-2 text-sm" @click="editingDate = false">取消</button>
          </div>
        </div>

        <p class="text-sm text-text-secondary">
          {{ myNickname }} ❤ {{ partner?.nickname || 'TA' }}
        </p>

        <!-- 设置按钮 -->
        <button
          class="absolute top-4 right-4 p-2 rounded-full bg-white/50 hover:bg-white/80 transition-colors"
          title="设置"
          @click="showSettings = true"
        >
          <Settings class="w-5 h-5 text-text-secondary" />
        </button>

        <!-- 修改纪念日入口 -->
        <button v-if="daysTogether !== null && !editingDate"
                class="absolute bottom-3 right-4 text-xs text-text-secondary/70 hover:text-rose-deep"
                @click="openDateEdit">
          修改纪念日
        </button>
      </div>

      <p v-if="error" class="text-sm text-rose-deep text-center mb-4">{{ error }}</p>

      <!-- 功能入口 -->
      <div class="grid grid-cols-2 gap-4 mb-8">
        <div class="card flex flex-col items-center py-6 cursor-pointer hover:-translate-y-1 transition-transform"
             @click="router.push('/diary')">
          <div class="w-12 h-12 rounded-full bg-lavender flex items-center justify-center mb-3">
            <Calendar class="w-6 h-6 text-white" />
          </div>
          <span class="font-medium" :style="{ color: 'var(--text-primary, #3D3A45)' }">时间线</span>
          <span class="text-xs text-text-secondary">我们的故事</span>
        </div>

        <div class="card flex flex-col items-center py-6 cursor-pointer hover:-translate-y-1 transition-transform"
             @click="router.push('/diary?write=1')">
          <div class="w-12 h-12 rounded-full bg-mint flex items-center justify-center mb-3">
            <PenLine class="w-6 h-6 text-text-primary" />
          </div>
          <span class="font-medium" :style="{ color: 'var(--text-primary, #3D3A45)' }">写日记</span>
          <span class="text-xs text-text-secondary">记录小确幸</span>
        </div>

        <div class="card flex flex-col items-center py-6 cursor-pointer hover:-translate-y-1 transition-transform"
             @click="router.push('/chat')">
          <div class="w-12 h-12 rounded-full flex items-center justify-center mb-3" :style="{ background: 'var(--accent-soft, #FFD6E0)' }">
            <MessageCircle class="w-6 h-6" :style="{ color: 'var(--accent, #FF9FB5)' }" />
          </div>
          <span class="font-medium" :style="{ color: 'var(--text-primary, #3D3A45)' }">聊天</span>
          <span class="text-xs text-text-secondary">和TA说说话</span>
        </div>
      </div>

      <!-- 倒计时 -->
      <div class="card mb-6">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-medium flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
            <Timer class="w-4 h-4" style="color: var(--accent, #FF9FB5)" />
            倒计时
          </h3>
          <button class="flex items-center gap-1 text-xs text-rose-deep hover:underline" @click="showAddCountdown = !showAddCountdown">
            <Plus class="w-3.5 h-3.5" /> 添加
          </button>
        </div>

        <!-- 添加表单 -->
        <div v-if="showAddCountdown" class="mb-4 p-3 rounded-2xl bg-cream-dark/60 space-y-2">
          <input v-model="cdTitle" type="text" placeholder="事件名称（如：100天纪念）" class="input-warm text-sm" />
          <input v-model="cdDate" type="date" class="input-warm text-sm" />
          <div class="flex flex-wrap gap-1.5">
            <button v-for="e in EMOJI_OPTIONS" :key="e"
                    class="w-8 h-8 rounded-full text-lg flex items-center justify-center transition-all"
                    :class="cdEmoji === e ? 'bg-rose/50 scale-110' : 'bg-cream-dark'"
                    @click="cdEmoji = e">{{ e }}</button>
          </div>
          <label class="flex items-center gap-2 text-xs text-text-secondary">
            <input v-model="cdRecurring" type="checkbox" class="accent-rose-deep" />
            每年重复（如生日）
          </label>
          <button class="btn-primary w-full text-sm py-2 disabled:opacity-50" :disabled="cdSubmitting" @click="submitCountdown">
            {{ cdSubmitting ? '添加中...' : '添加倒计时' }}
          </button>
        </div>

        <!-- 倒计时列表 -->
        <div v-if="countdowns.length === 0 && !showAddCountdown" class="text-center text-text-secondary/60 py-6">
          ⏳ 还没有倒计时，点击"添加"创建一个吧
        </div>
        <div v-else class="space-y-2">
          <div v-for="cd in countdowns" :key="cd.id"
               class="flex items-center gap-3 p-3 rounded-2xl bg-cream-dark/60">
            <span class="text-2xl">{{ cd.emoji }}</span>
            <div class="flex-1 min-w-0">
              <p class="font-medium text-sm truncate" :style="{ color: 'var(--text-primary, #3D3A45)' }">{{ cd.title }}</p>
              <p class="text-xs text-text-secondary">
                {{ cd.is_recurring ? '每年重复' : cd.target_date }}
              </p>
            </div>
            <div class="text-right">
              <p class="text-lg font-bold" :style="{ color: countdownDays(cd) <= 7 ? 'var(--accent, #FF9FB5)' : 'var(--text-primary, #3D3A45)' }">
                {{ countdownDays(cd) === 0 ? '🎉 今天!' : countdownDays(cd) > 0 ? countdownDays(cd) : Math.abs(countdownDays(cd)) }}
              </p>
              <p class="text-[10px] text-text-secondary">{{ countdownDays(cd) === 0 ? '' : countdownDays(cd) > 0 ? '天后' : '天前' }}</p>
            </div>
            <button class="text-text-secondary/40 hover:text-rose-deep p-1" @click="removeCountdown(cd.id)">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- 异地定位 -->
      <div class="card mb-6">
        <h3 class="font-medium mb-3 flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          <MapPin class="w-4 h-4" style="color: var(--accent, #FF9FB5)" />
          此刻的我们
        </h3>
        <div class="flex items-center gap-3">
          <div class="flex-1 p-3 rounded-2xl bg-cream-dark/60 text-center">
            <p class="text-xs text-text-secondary mb-1">我</p>
            <p class="text-sm font-medium" :style="{ color: 'var(--text-primary, #3D3A45)' }">
              {{ myCity || '未分享' }}
            </p>
          </div>
          <Heart class="w-5 h-5 shrink-0" style="color: var(--accent, #FF9FB5); fill: var(--accent, #FF9FB5)" />
          <div class="flex-1 p-3 rounded-2xl bg-cream-dark/60 text-center">
            <p class="text-xs text-text-secondary mb-1">{{ partner?.nickname || 'TA' }}</p>
            <p class="text-sm font-medium" :style="{ color: 'var(--text-primary, #3D3A45)' }">
              {{ partnerLocation?.city || '未分享' }}
            </p>
          </div>
        </div>
        <button class="btn-primary w-full mt-3 text-sm py-2 flex items-center justify-center gap-2 disabled:opacity-50"
                :disabled="sharingLocation" @click="shareMyLocation">
          <MapPin class="w-4 h-4" />
          {{ sharingLocation ? '定位中...' : '分享我的位置' }}
        </button>
        <p class="text-[10px] text-text-secondary/60 text-center mt-2">只显示城市名，不暴露精确位置</p>
      </div>

      <!-- 最近记录 -->
      <div class="card">
        <h3 class="font-medium mb-4 flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          <Clock class="w-4 h-4 text-lavender-deep" />
          最近的小确幸
        </h3>
        <div v-if="memories.length === 0" class="text-center text-text-secondary/60 py-8">
          💌 还没有记录哦~ 快去写第一篇吧
        </div>
        <div v-else class="space-y-3">
          <div v-for="m in memories" :key="m.id" class="p-3 rounded-2xl bg-cream-dark/60">
            <div class="flex items-center gap-2 mb-1 text-xs text-text-secondary">
              <span>{{ authorName(m) }}</span>
              <span v-if="m.mood">{{ MOOD_EMOJI[m.mood] || '' }}</span>
              <span class="ml-auto px-2 py-0.5 rounded-full text-[10px]"
                    :class="m.visibility === 'private' ? 'bg-lavender/50' : 'bg-mint/60'">
                {{ m.visibility === 'private' ? '仅自己' : '共同' }}
              </span>
            </div>
            <p class="text-sm text-text-primary line-clamp-2">{{ m.content }}</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部导航 -->
    <nav class="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-border px-6 py-4 z-20">
      <div class="max-w-md mx-auto flex justify-around">
        <button class="flex flex-col items-center" style="color: var(--accent, #FF9FB5)">
          <Heart class="w-6 h-6" style="fill: var(--accent, #FF9FB5)" />
          <span class="text-xs mt-1">首页</span>
        </button>
        <button class="flex flex-col items-center text-text-secondary" @click="router.push('/diary')">
          <PenLine class="w-6 h-6" />
          <span class="text-xs mt-1">日记</span>
        </button>
        <button class="flex flex-col items-center text-text-secondary" @click="showSettings = true">
          <Settings class="w-6 h-6" />
          <span class="text-xs mt-1">设置</span>
        </button>
      </div>
    </nav>

    <!-- 设置面板 -->
    <div v-if="showSettings" class="fixed inset-0 z-30 flex items-end justify-center bg-black/30" @click.self="showSettings = false">
      <div class="w-full max-w-md bg-white rounded-t-3xl p-6 pb-8">
        <div class="flex items-center justify-between mb-6">
          <h3 class="text-lg font-bold" :style="{ color: 'var(--text-primary, #3D3A45)' }">设置</h3>
          <button @click="showSettings = false"><X class="w-5 h-5 text-text-secondary" /></button>
        </div>
        <button class="w-full flex items-center gap-3 p-4 rounded-2xl bg-cream-dark mb-3" @click="router.push('/admin')">
          <Megaphone class="w-5 h-5 text-lavender-deep" />
          <span class="text-text-primary">管理员后台</span>
        </button>
        <button class="w-full flex items-center gap-3 p-4 rounded-2xl bg-cream-dark" @click="handleLogout">
          <LogOut class="w-5 h-5 text-text-secondary" />
          <span class="text-text-primary">退出登录</span>
        </button>
        <p v-if="error" class="text-sm text-rose-deep mt-3">{{ error }}</p>
      </div>
    </div>
  </div>
</template>
