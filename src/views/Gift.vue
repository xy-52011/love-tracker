<script setup lang="ts">
/**
 * 一周年礼物页：打开即全屏播放视频 → 播完淡入「开启新年礼物」→ 输入暗号 → 转盘抽奖（只有一次机会）
 */
import { computed, onMounted, ref } from 'vue'
import LotteryWheel from '@/components/gift/LotteryWheel.vue'
import { GIFT, GIFT_ADMIN_CODE, GIFT_PRIZES } from '@/config/gift'
import {
  drawLottery,
  exportLotteryRecord,
  getLotteryState,
  prizeIndexFromDrawnAt,
  resetLottery,
  unlockLottery,
  type LotteryState,
} from '@/services/giftLottery'

type Stage = 'video' | 'ready' | 'gate' | 'wheel'

const stage = ref<Stage>('video')
const videoRef = ref<HTMLVideoElement | null>(null)
const needSoundTap = ref(false)
const needManualPlay = ref(false)
const videoError = ref('')

const passcode = ref('')
const unlockedCode = ref('')
const gateChecking = ref(false)
const gateError = ref('')

const state = ref<LotteryState | null>(null)
const loadingState = ref(false)
const stateError = ref('')
const actionError = ref('')
const spinning = ref(false)
const spinToken = ref(0)
const targetIndex = ref<number | null>(null)
const landed = ref(false)

const showReset = ref(false)
const adminCode = ref('')
const resetting = ref(false)

const alreadyDrawn = computed(() => state.value !== null)
const prize = computed(() => (targetIndex.value === null ? null : GIFT_PRIZES[targetIndex.value]))
const drawnAtText = computed(() =>
  state.value
    ? new Date(state.value.drawnAt).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '',
)
const hint = computed(() => {
  if (loadingState.value) return '正在读取抽奖状态…'
  if (stateError.value) return '抽奖状态读取失败，暂时不能抽奖'
  if (alreadyDrawn.value) return '已经抽过啦，礼物正在路上'
  return '只有一次机会，想好了再转～'
})
const wheelLabel = computed(() => {
  if (loadingState.value) return '加载中'
  if (stateError.value) return '暂不可用'
  if (alreadyDrawn.value) return '已抽完'
  return '开始'
})

// ---------- 视频 ----------
async function startPlayback() {
  const video = videoRef.value
  if (!video) return
  needManualPlay.value = false
  video.muted = false
  try {
    await video.play()
    needSoundTap.value = false
  } catch {
    // 浏览器拦截带声音的自动播放：先静音自动播，再提示点一下开声音
    video.muted = true
    try {
      await video.play()
      needSoundTap.value = true
    } catch {
      needManualPlay.value = true
    }
  }
}

async function enableSound() {
  const video = videoRef.value
  if (!video) return
  video.muted = false
  needSoundTap.value = false
  try {
    await video.play()
  } catch {
    // 忽略：用户可以再点一次
  }
}

function onVideoError() {
  videoError.value = '视频没有加载成功，可以直接开启礼物'
  stage.value = 'ready'
}

function replay() {
  const video = videoRef.value
  if (!video) return
  stage.value = 'video'
  video.currentTime = 0
  video.play().catch(() => {})
}

onMounted(startPlayback)

// ---------- 暗号 ----------
async function openGift() {
  stage.value = 'gate'
  videoRef.value?.pause()
}

async function submitPasscode() {
  const code = passcode.value.trim()
  if (!code || gateChecking.value) return
  gateChecking.value = true
  gateError.value = ''
  try {
    const ok = await unlockLottery(code)
    if (!ok) {
      gateError.value = '暗号不对，再想想～'
      return
    }
    unlockedCode.value = code
    stage.value = 'wheel'
    await loadState()
  } catch (e) {
    gateError.value = e instanceof Error ? `暗号校验失败：${e.message}` : '暗号校验失败，请稍后再试'
  } finally {
    gateChecking.value = false
  }
}

// ---------- 抽奖 ----------
async function handleSpin() {
  if (spinning.value || state.value) return
  spinning.value = true
  actionError.value = ''
  try {
    const drawn = await drawLottery(unlockedCode.value)
    state.value = drawn
    targetIndex.value = prizeIndexFromDrawnAt(drawn.drawnAt)
    spinToken.value += 1
  } catch (e) {
    spinning.value = false
    actionError.value = e instanceof Error ? e.message : '抽奖失败，请稍后重试'
  }
}

async function loadState() {
  loadingState.value = true
  stateError.value = ''
  try {
    const current = await getLotteryState()
    state.value = current
    if (current) {
      targetIndex.value = prizeIndexFromDrawnAt(current.drawnAt)
      landed.value = true
    }
  } catch (e) {
    stateError.value = e instanceof Error ? e.message : '读取抽奖状态失败'
  } finally {
    loadingState.value = false
  }
}

function onLanded() {
  spinning.value = false
  landed.value = true
}

async function handleReset() {
  if (!adminCode.value.trim() || resetting.value) return
  resetting.value = true
  actionError.value = ''
  try {
    await resetLottery(adminCode.value.trim())
    state.value = null
    targetIndex.value = null
    landed.value = false
    spinToken.value = 0
    showReset.value = false
    adminCode.value = ''
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : '删除失败'
  } finally {
    resetting.value = false
  }
}
</script>

<template>
  <div class="gift-page relative flex h-[100dvh] w-full flex-col items-center justify-center overflow-hidden">
    <!-- 阶段一：全屏播放视频 -->
    <video
      v-if="stage !== 'wheel'"
      ref="videoRef"
      class="h-full w-full object-contain"
      :src="GIFT.videoUrl"
      :poster="GIFT.posterUrl"
      playsinline
      webkit-playsinline
      x5-video-player-type="h5-page"
      x5-playsinline
      preload="auto"
      @ended="stage = 'ready'"
      @error="onVideoError"
    />

    <!-- 静音自动播放时：点一下开声音 -->
    <button
      v-if="stage === 'video' && needSoundTap"
      type="button"
      class="absolute bottom-8 left-1/2 -translate-x-1/2 rounded-full bg-white/80 px-5 py-2 text-sm text-[#A65C6E] shadow-sm backdrop-blur"
      @click="enableSound"
    >
      🔈 点击开启声音
    </button>

    <!-- 自动播放被完全拦截：手动开始 -->
    <button
      v-if="stage === 'video' && needManualPlay"
      type="button"
      class="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85 px-8 py-4 text-base font-semibold text-[#A65C6E] shadow-lg backdrop-blur"
      @click="startPlayback"
    >
      ▶ 点击开始播放
    </button>

    <!-- 阶段二：播完淡入按钮 -->
    <div v-if="stage === 'ready'" class="fade-in absolute inset-0 flex flex-col items-center justify-center gap-4">
      <p v-if="videoError" class="px-6 text-center text-sm text-[#BA8494]">{{ videoError }}</p>
      <button
        type="button"
        class="gift-btn rounded-full px-9 py-4 text-lg font-semibold text-white"
        @click="openGift"
      >
        🎁 {{ GIFT.openButton }}
      </button>
      <button
        v-if="!videoError"
        type="button"
        class="text-xs text-[#C9A0AB] underline-offset-4 hover:underline"
        @click="replay"
      >
        再看一遍
      </button>
    </div>

    <!-- 阶段三：输入暗号 -->
    <div
      v-else-if="stage === 'gate'"
      class="fade-in absolute inset-0 flex flex-col items-center justify-center px-6"
    >
      <div
        class="w-full max-w-[320px] rounded-3xl bg-white/85 px-6 py-6 text-center shadow-[0_8px_28px_rgba(240,150,170,0.25)] backdrop-blur"
      >
        <p class="text-lg font-bold text-[#A65C6E]">🔒 输入暗号</p>
        <p class="mt-1 text-xs text-[#BA8494]">只有知道暗号的人才能开启这份礼物</p>
        <input
          v-model="passcode"
          type="text"
          autocomplete="off"
          autocapitalize="none"
          autocorrect="off"
          spellcheck="false"
          placeholder="暗号"
          class="mt-4 w-full rounded-full border border-[#F3C6D0] bg-white px-4 py-2 text-center text-base text-[#8A4F5E] outline-none"
          @keyup.enter="submitPasscode"
        />
        <p v-if="gateError" class="mt-2 text-xs text-[#C0566F]">{{ gateError }}</p>
        <button
          type="button"
          class="gift-btn mt-4 rounded-full px-8 py-3 text-base font-semibold text-white disabled:opacity-60"
          :disabled="gateChecking || !passcode.trim()"
          @click="submitPasscode"
        >
          {{ gateChecking ? '验证中…' : '确认' }}
        </button>
      </div>
    </div>

    <!-- 阶段四：转盘抽奖 -->
    <div
      v-else-if="stage === 'wheel'"
      class="fade-in flex h-full w-full flex-col items-center overflow-y-auto px-5 py-8"
    >
      <h1 class="text-2xl font-bold text-[#A65C6E]">{{ GIFT.wheelTitle }}</h1>
      <p class="mt-1 text-sm text-[#BA8494]">{{ hint }}</p>

      <div class="mt-5 w-full max-w-[340px]">
        <LotteryWheel
          :prizes="GIFT_PRIZES"
          :target-index="targetIndex"
          :spin-token="spinToken"
          :disabled="alreadyDrawn || loadingState || Boolean(stateError)"
          :label="wheelLabel"
          @spin="handleSpin"
          @landed="onLanded"
        />
      </div>

      <!-- 抽奖结果 -->
      <div
        v-if="landed && prize"
        class="mt-5 w-full max-w-[340px] rounded-3xl bg-white/80 px-5 py-4 text-center shadow-[0_8px_28px_rgba(240,150,170,0.25)] backdrop-blur"
      >
        <p class="text-xs text-[#BA8494]">恭喜抽中</p>
        <p class="mt-1 text-xl font-bold text-[#A65C6E]">{{ prize.emoji }} {{ prize.name }}</p>
        <p v-if="prize.note" class="mt-1 text-xs text-[#BA8494]">{{ prize.note }}</p>
        <p class="mt-2 text-[11px] text-[#C9A0AB]">已锁定，只有这一次机会 · {{ drawnAtText }}</p>
      </div>

      <p v-if="stateError || actionError" class="mt-4 px-4 text-center text-xs text-[#C0566F]">
        {{ stateError || actionError }}
      </p>

      <!-- 全部礼物选项 -->
      <div class="mt-6 w-full max-w-[360px]">
        <p class="mb-2 text-center text-xs text-[#BA8494]">全部礼物</p>
        <ul class="grid grid-cols-2 gap-2">
          <li
            v-for="(item, index) in GIFT_PRIZES"
            :key="item.key"
            class="flex items-center gap-2 rounded-2xl bg-white/70 px-3 py-2"
            :class="landed && index === targetIndex ? 'ring-2 ring-[#F08CA6]' : ''"
          >
            <span class="text-lg">{{ item.emoji }}</span>
            <span class="flex flex-col">
              <span class="text-sm text-[#8A4F5E]">{{ item.name }}</span>
              <span v-if="item.note" class="text-[11px] text-[#C9A0AB]">{{ item.note }}</span>
            </span>
          </li>
        </ul>
      </div>

      <!-- 数据说明：导出 / 删除 -->
      <div class="mt-6 flex flex-col items-center gap-2 pb-4 text-[11px] text-[#C9A0AB]">
        <p>后端只记录「是否已抽」和抽取时间，不存任何照片</p>
        <div class="flex gap-4">
          <button type="button" class="underline-offset-4 hover:underline" @click="exportLotteryRecord(state)">
            导出抽奖记录
          </button>
          <button
            v-if="GIFT_ADMIN_CODE"
            type="button"
            class="underline-offset-4 hover:underline"
            @click="showReset = !showReset"
          >
            删除抽奖记录
          </button>
        </div>
        <div v-if="showReset" class="flex items-center gap-2">
          <input
            v-model="adminCode"
            type="password"
            placeholder="管理码"
            class="w-32 rounded-full border border-[#F3C6D0] bg-white/80 px-3 py-1 text-center text-xs text-[#8A4F5E] outline-none"
          />
          <button
            type="button"
            class="rounded-full bg-[#F08CA6] px-3 py-1 text-white disabled:opacity-60"
            :disabled="resetting || !adminCode.trim()"
            @click="handleReset"
          >
            确认删除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gift-page {
  background: linear-gradient(160deg, #fff8f3 0%, #fad6dc 100%);
  font-family: 'MiSans', 'HarmonyOS Sans', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
}

.fade-in {
  animation: fade-in 0.9s ease-out both;
}

.gift-btn {
  background: linear-gradient(135deg, #ffb9cb 0%, #f08ca6 100%);
  animation: gift-pop 2.4s ease-in-out infinite;
}

@keyframes fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes gift-pop {
  0%, 100% {
    transform: scale(1);
    box-shadow: 0 10px 30px rgba(240, 140, 166, 0.45);
  }
  50% {
    transform: scale(1.05);
    box-shadow: 0 14px 38px rgba(240, 140, 166, 0.65);
  }
}
</style>
