<script setup lang="ts">
/**
 * 抽奖转盘：8 个扇区，中心按钮触发抽奖。
 * 指针固定在正上方，转盘旋转到目标扇区停在指针下。
 */
import { computed, ref, watch } from 'vue'
import type { GiftPrize } from '@/types'

const props = defineProps<{
  prizes: GiftPrize[]
  /** 目标扇区下标；页面加载时已抽过则直接定格到该扇区 */
  targetIndex: number | null
  /** 每次需要转动时 +1 */
  spinToken: number
  disabled: boolean
  /** 中心按钮文字（转动中会固定显示「抽奖中」） */
  label: string
}>()

const emit = defineEmits<{
  (e: 'spin'): void
  (e: 'landed', index: number): void
}>()

const DURATION = 4600
const SECTOR_COLORS = ['#FFE3EA', '#FFF2DE', '#ECE3F8', '#DEF4E9']
const RADIUS = 190

const rotation = ref(0)
const spinning = ref(false)

const sector = computed(() => 360 / props.prizes.length)

const bulbs = computed(() =>
  Array.from({ length: 16 }, (_, n) => {
    const a = ((n * 22.5 - 90) * Math.PI) / 180
    return { cx: 200 + 193 * Math.cos(a), cy: 200 + 193 * Math.sin(a), fill: n % 2 ? '#FFE9A8' : '#FFD0DC' }
  }),
)

function sectorPath(i: number) {
  const a0 = ((i * sector.value - 90) * Math.PI) / 180
  const a1 = (((i + 1) * sector.value - 90) * Math.PI) / 180
  const x0 = 200 + RADIUS * Math.cos(a0)
  const y0 = 200 + RADIUS * Math.sin(a0)
  const x1 = 200 + RADIUS * Math.cos(a1)
  const y1 = 200 + RADIUS * Math.sin(a1)
  return `M200 200 L${x0} ${y0} A${RADIUS} ${RADIUS} 0 0 1 ${x1} ${y1} Z`
}

/** 让第 index 个扇区的中心转到指针（正上方）所需的角度 */
function angleFor(index: number) {
  return 360 - (index * sector.value + sector.value / 2)
}

function settle(index: number) {
  rotation.value = angleFor(index) % 360
}

function spin(index: number) {
  const delta = (((angleFor(index) - rotation.value) % 360) + 360) % 360
  rotation.value += 360 * 5 + delta
  spinning.value = true
  window.setTimeout(() => {
    spinning.value = false
    emit('landed', index)
  }, DURATION + 80)
}

watch(
  () => props.targetIndex,
  (index) => {
    if (index !== null && props.spinToken === 0) settle(index)
  },
  { immediate: true },
)

watch(
  () => props.spinToken,
  (token) => {
    if (token > 0 && props.targetIndex !== null) spin(props.targetIndex)
  },
)
</script>

<template>
  <div class="relative mx-auto aspect-square w-full select-none">
    <!-- 转盘本体 -->
    <div
      class="h-full w-full"
      :style="{
        transform: `rotate(${rotation}deg)`,
        transition: spinning ? `transform ${DURATION}ms cubic-bezier(0.16, 0.84, 0.24, 1)` : 'none',
      }"
    >
      <svg viewBox="0 0 400 400" class="h-full w-full drop-shadow-[0_12px_28px_rgba(232,150,170,0.35)]">
        <circle cx="200" cy="200" r="197" fill="#ffffff" />
        <g v-for="(p, i) in prizes" :key="p.key">
          <path :d="sectorPath(i)" :fill="SECTOR_COLORS[i % SECTOR_COLORS.length]" stroke="#ffffff" stroke-width="2" />
          <g :transform="`rotate(${i * sector + sector / 2} 200 200)`">
            <text x="200" y="48" text-anchor="middle" font-size="26">{{ p.emoji }}</text>
            <text x="200" y="78" text-anchor="middle" font-size="15" font-weight="600" fill="#8A4F5E">{{ p.name }}</text>
          </g>
        </g>
        <circle cx="200" cy="200" :r="RADIUS" fill="none" stroke="#F7B7C6" stroke-width="5" />
        <circle
          v-for="(b, n) in bulbs"
          :key="n"
          :cx="b.cx"
          :cy="b.cy"
          r="4.5"
          :fill="b.fill"
          class="bulb"
          :style="{ animationDelay: `${(n % 4) * 0.35}s` }"
        />
      </svg>
    </div>

    <!-- 指针（固定在正上方） -->
    <svg viewBox="0 0 40 48" class="pointer-events-none absolute left-1/2 top-[-8px] h-12 w-10 -translate-x-1/2 drop-shadow">
      <path d="M20 46 L4 12 A16 16 0 0 1 36 12 Z" fill="#F08CA6" stroke="#ffffff" stroke-width="3" stroke-linejoin="round" />
    </svg>

    <!-- 中心按钮 -->
    <button
      type="button"
      class="absolute left-1/2 top-1/2 flex h-[23%] w-[23%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-[#FFB9CB] to-[#F08CA6] text-sm font-semibold text-white shadow-[0_6px_18px_rgba(240,140,166,0.55)] ring-4 ring-white transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
      :disabled="disabled || spinning"
      @click="emit('spin')"
    >
      {{ spinning ? '抽奖中' : label }}
    </button>
  </div>
</template>

<style scoped>
.bulb {
  animation: bulb-twinkle 1.4s ease-in-out infinite;
}
@keyframes bulb-twinkle {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
</style>
