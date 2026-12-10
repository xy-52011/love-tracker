<script setup lang="ts">
import { Megaphone } from 'lucide-vue-next'
import type { Announcement } from '@/types'

const props = defineProps<{
  announcement: Announcement
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

function close() {
  emit('close')
}
</script>

<template>
  <!-- 全屏公告遮罩 -->
  <div class="fixed inset-0 z-[100] flex items-center justify-center p-6">
    <!-- 背景 -->
    <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="close" />

    <!-- 公告卡片 -->
    <div class="relative w-full max-w-md bg-white rounded-3xl p-8 shadow-2xl animate-pop">
      <!-- 顶部图标 -->
      <div class="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center"
           :style="{ background: 'var(--accent-soft, #FFD6E0)' }">
        <Megaphone class="w-8 h-8" :style="{ color: 'var(--accent, #FF9FB5)' }" />
      </div>

      <p class="text-center text-xs tracking-widest mb-2" :style="{ color: 'var(--accent, #FF9FB5)' }">
        📢 全屏公告
      </p>
      <h2 class="text-xl font-bold text-center mb-4" :style="{ color: 'var(--text-primary, #3D3A45)' }">
        {{ announcement.title }}
      </h2>

      <div class="max-h-64 overflow-y-auto mb-6 whitespace-pre-wrap break-words text-sm leading-relaxed"
           :style="{ color: 'var(--text-secondary, #7A7585)' }">
        {{ announcement.content }}
      </div>

      <button class="btn-primary w-full flex items-center justify-center gap-2" @click="close">
        我知道了
      </button>
    </div>
  </div>
</template>

<style scoped>
@keyframes pop {
  from { opacity: 0; transform: scale(0.9) translateY(20px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
.animate-pop {
  animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}
</style>
