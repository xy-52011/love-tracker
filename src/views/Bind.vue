<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Users, Copy, Check, ArrowRight, Sparkles, RefreshCw } from 'lucide-vue-next'
import { INVITE_CODE } from '@/config/app'
import { getAuthState, refreshProfile } from '@/services/auth'
import { createCouple, joinCoupleWithCode, renewInviteCode, getMyCouple } from '@/services/couple'

const router = useRouter()

const stage = ref<'loading' | 'generate' | 'waiting' | 'enter'>('loading')
const myInviteCode = ref('')
const partnerCode = ref('')
const startDateStr = ref('')
const copied = ref(false)
const busy = ref(false)
const error = ref('')
const expired = ref(false)

let waitTimer: number | null = null

function stopWaiting() {
  if (waitTimer) {
    clearInterval(waitTimer)
    waitTimer = null
  }
}

// 等待期间轮询：对方一旦绑定，自己这边立刻进入双人世界
function startWaiting() {
  stopWaiting()
  waitTimer = window.setInterval(async () => {
    const state = await refreshProfile()
    if (state.isBound) {
      stopWaiting()
      router.push('/home')
    }
  }, 4000)
}

onMounted(async () => {
  const state = await refreshProfile()
  if (state.isBound) {
    router.push('/home')
    return
  }
  if (state.coupleId) {
    const couple = await getMyCouple()
    if (couple?.invite_code) {
      myInviteCode.value = couple.invite_code
      expired.value = false
    } else if (couple) {
      expired.value = true
    }
    stage.value = 'waiting'
    startWaiting()
    return
  }
  stage.value = 'generate'
})

onUnmounted(stopWaiting)

async function generateCode() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const { inviteCode } = await createCouple(startDateStr.value || undefined)
    await refreshProfile()
    myInviteCode.value = inviteCode
    expired.value = false
    stage.value = 'waiting'
    startWaiting()
  } catch (e) {
    const msg = e instanceof Error ? e.message : '生成失败'
    // 如果已经建过情侣空间（例如重复点击），直接进入等待
    if (msg.includes('已经有情侣空间')) {
      const couple = await getMyCouple()
      if (couple?.invite_code) {
        myInviteCode.value = couple.invite_code
        stage.value = 'waiting'
        startWaiting()
        return
      }
    }
    error.value = msg
    alert('生成邀请码失败：' + msg)
  } finally {
    busy.value = false
  }
}

async function renewCode() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    myInviteCode.value = await renewInviteCode()
    expired.value = false
    startWaiting()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '重新生成失败'
  } finally {
    busy.value = false
  }
}

async function copyCode() {
  if (!myInviteCode.value) return
  try {
    await navigator.clipboard.writeText(myInviteCode.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 2000)
  } catch {
    error.value = '复制失败，请手动长按选择复制'
  }
}

async function handleBind() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await joinCoupleWithCode(partnerCode.value)
    await refreshProfile()
    router.push('/home')
  } catch (e) {
    const msg = e instanceof Error ? e.message : '绑定失败'
    error.value = msg
    alert('绑定失败：' + msg)
  } finally {
    busy.value = false
  }
}

const canBind = computed(() => partnerCode.value.trim().length === INVITE_CODE.length)
const myNickname = computed(() => getAuthState().nickname || '我')
</script>

<template>
  <div class="min-h-screen flex flex-col justify-center px-6">
    <router-link to="/" class="self-start mb-8 text-text-secondary hover:text-rose-deep transition-colors">
      ← 返回
    </router-link>

    <!-- 标题 -->
    <div class="text-center mb-10">
      <div class="w-20 h-20 mx-auto mb-4 rounded-full flex items-center justify-center shadow-card"
           :style="{ background: 'var(--accent, #B8A0D9)' }">
        <Users class="w-10 h-10 text-white" />
      </div>
      <h2 class="text-2xl font-bold mb-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">邀请TA 💌</h2>
      <p class="text-text-secondary">创建专属的双人空间，只有你们俩能看到</p>
    </div>

    <!-- 加载中 -->
    <p v-if="stage === 'loading'" class="text-center text-text-secondary">加载中...</p>

    <!-- 阶段1：生成邀请码 -->
    <div v-else-if="stage === 'generate'" class="space-y-4">
      <div>
        <label class="block text-sm text-text-secondary mb-2">我们在一起的日期（可选）</label>
        <input v-model="startDateStr" type="date" class="input-warm" />
      </div>
      <button @click="generateCode" :disabled="busy"
              class="btn-primary w-full flex items-center justify-center gap-2 text-lg disabled:opacity-50">
        <Sparkles class="w-5 h-5" />
        {{ busy ? '创建中...' : '生成我的邀请码' }}
      </button>
      <p class="text-center text-sm text-text-secondary">或者</p>
      <button @click="stage = 'enter'" class="w-full text-rose-deep hover:underline">
        我有TA的邀请码 →
      </button>
      <p v-if="error" class="text-sm text-rose-deep text-center">{{ error }}</p>
    </div>

    <!-- 阶段2：显示邀请码等TA -->
    <div v-else-if="stage === 'waiting'" class="card text-center">
      <template v-if="myInviteCode">
        <p class="text-text-secondary mb-4">把这串邀请码发给TA 👇</p>
        <div class="text-5xl font-bold tracking-[0.3em] text-rose-deep py-4 mb-6 bg-cream-dark rounded-2xl">
          {{ myInviteCode }}
        </div>
        <button @click="copyCode" class="btn-ghost w-full flex items-center justify-center gap-2 mb-4">
          <Check v-if="copied" class="w-4 h-4 text-mint" />
          <Copy v-else class="w-4 h-4" />
          {{ copied ? '已复制！' : '复制邀请码' }}
        </button>
      </template>
      <template v-else>
        <p class="text-text-secondary mb-4">邀请码已失效</p>
      </template>

      <div class="flex items-center justify-center gap-2 text-sm text-text-secondary mb-4">
        <RefreshCw class="w-4 h-4 animate-spin" style="animation-duration: 3s" />
        正在等待 {{ myNickname }} 的另一半加入...
      </div>

      <button v-if="expired" @click="renewCode" :disabled="busy"
              class="btn-primary w-full mb-3 disabled:opacity-50">
        {{ busy ? '生成中...' : '重新生成邀请码' }}
      </button>

      <button @click="stage = 'enter'" class="text-sm text-text-secondary hover:text-rose-deep">
        TA已经发我了？点这里输入TA的邀请码
      </button>
    </div>

    <!-- 阶段3：输入TA的邀请码 -->
    <div v-else class="space-y-4">
      <div class="relative">
        <input
          v-model="partnerCode"
          type="text"
          :maxlength="INVITE_CODE.length"
          placeholder="输入TA的6位邀请码"
          class="input-warm text-center text-2xl tracking-[0.3em] uppercase"
        />
      </div>
      <button
        @click="handleBind"
        :disabled="!canBind || busy"
        class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {{ busy ? '绑定中...' : '和TA绑定' }}
        <ArrowRight class="w-4 h-4" v-if="!busy" />
      </button>
      <p v-if="error" class="text-sm text-rose-deep text-center">{{ error }}</p>
      <button @click="stage = 'generate'" class="w-full text-sm text-text-secondary hover:text-rose-deep">
        ← 返回生成我的邀请码
      </button>
    </div>
  </div>
</template>
