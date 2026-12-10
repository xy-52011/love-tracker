<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTheme } from '@/composables/useTheme'

const { timeStr, dateStr, timeTheme, seasonTheme, holiday, particles } = useTheme()

// ======= 粒子层（节日粒子优先，其次季节粒子） =======
interface Particle { id: number; emoji: string; left: string; duration: string; delay: string; size: string }
const particleList = ref<Particle[]>([])

function createParticles() {
  if (particles.value.length === 0) { particleList.value = []; return }
  const count = 12
  particleList.value = Array.from({ length: count }, (_, i) => ({
    id: i,
    emoji: particles.value[Math.floor(Math.random() * particles.value.length)],
    left: `${Math.random() * 100}%`,
    duration: `${8 + Math.random() * 10}s`,
    delay: `${Math.random() * 15}s`,
    size: `${0.8 + Math.random() * 0.8}rem`,
  }))
}

onMounted(createParticles)

// 粒子数组变了（节日/季节切换）就重生成
watch(() => particles.value.join(','), () => { createParticles() })

const seasonDecor = computed(() => seasonTheme.value.decoration as string)
const timeDecor = computed(() => (timeTheme.value as any).decoration as string)
const seasonLabel = computed(() => seasonTheme.value.label as string)
const timeLabel = computed(() => timeTheme.value.label as string)
const holidayName = computed(() => holiday.value?.name as string | undefined)
const holidayEmoji = computed(() => holiday.value?.emoji as string | undefined)
</script>

<template>
  <!-- 粒子飘落层 -->
  <div class="season-particles">
    <span
      v-for="p in particleList"
      :key="p.id"
      class="season-particle"
      :style="{
        left: p.left,
        animationDuration: p.duration,
        animationDelay: p.delay,
        fontSize: p.size,
      }"
    >{{ p.emoji }}</span>
  </div>

  <!-- 主题头部 -->
  <header class="theme-header">
    <div class="clock">
      <div class="clock-text text-2xl font-bold">{{ timeStr }}</div>
      <div class="text-xs opacity-70 mt-0.5">{{ dateStr }}</div>
    </div>

    <div class="tags flex gap-2 flex-wrap justify-end">
      <!-- 节日标签（有节日时最显眼） -->
      <span v-if="holiday" class="tag tag-holiday">
        {{ holidayEmoji }} {{ holidayName }} 🎉
      </span>
      <span class="tag">{{ timeDecor }} {{ timeLabel }}</span>
      <span class="tag">{{ seasonDecor }} {{ seasonLabel }}季</span>
    </div>
  </header>
</template>

<style scoped>
.theme-header {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 1.25rem 1.5rem;
  z-index: 50;
  pointer-events: none;
}
.theme-header > * { pointer-events: auto; }

.clock {
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(12px);
  padding: 0.5rem 1rem;
  border-radius: 1rem;
  box-shadow: 0 2px 12px rgba(0,0,0,0.06);
}
.is-night .clock {
  background: rgba(45, 43, 61, 0.6);
}

.tag {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(8px);
  padding: 0.3rem 0.75rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(0,0,0,0.05);
}
.tag-holiday {
  background: linear-gradient(135deg, #FFD6E0, #FFB366);
  color: white;
  font-weight: 700;
  animation: pulse-holiday 2s ease-in-out infinite;
  box-shadow: 0 4px 16px rgba(255, 159, 181, 0.4);
}
@keyframes pulse-holiday {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.03); }
}
.is-night .tag {
  background: rgba(45, 43, 61, 0.6);
}

.season-particles {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
}
</style>
