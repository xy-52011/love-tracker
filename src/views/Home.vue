<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { Heart, Calendar, Settings, PenLine, Clock } from 'lucide-vue-next'
import { DEFAULT_BACKGROUND } from '@/config/app'

const router = useRouter()

// TODO: 接入 Supabase 后，从 couples 表读取这些数据
const coupleName = ref('我们的小世界')
const startDate = ref<Date | null>(null)
const backgroundTempUrl = ref<string | null>(null)

// 在一起多少天
const daysTogether = computed(() => {
  if (!startDate.value) return 0
  const diff = Date.now() - new Date(startDate.value).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
})

// 背景样式（结合默认渐变 + 自定义图）
const backgroundStyle = computed(() => {
  if (backgroundTempUrl.value) {
    return {
      backgroundImage: `url(${backgroundTempUrl.value})`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }
  }
  return {
    background: DEFAULT_BACKGROUND.cssGradient,
  }
})

// 临时点击处理（后续替换为真实路由跳转）
function showComingSoon(feature: string) {
  alert(`${feature}功能待实现，敬请期待~`)
}
</script>

<template>
  <!-- 双人世界容器（全屏背景） -->
  <div class="min-h-screen relative overflow-hidden" :style="backgroundStyle">
    <!-- 渐变蒙层（让前景文字更清晰） -->
    <div class="absolute inset-0 bg-gradient-to-b from-cream/10 via-transparent to-cream/60" />

    <!-- 内容区 -->
    <div class="relative z-10 px-6 pt-10 pb-24 max-w-md mx-auto">
      <!-- 顶部：情侣档案卡片 -->
      <div class="card text-center mb-8 relative">
        <!-- 情侣名 -->
        <h1 class="text-2xl font-bold text-text-primary mb-4 flex items-center justify-center gap-2">
          <Heart class="w-6 h-6 text-rose-deep fill-rose-deep" />
          {{ coupleName }}
          <Heart class="w-6 h-6 text-rose-deep fill-rose-deep" />
        </h1>

        <!-- 在一起天数 -->
        <div class="bg-rose/30 rounded-2xl py-4 px-6 inline-block mb-4">
          <p class="text-sm text-text-secondary mb-1">已经甜了</p>
          <p class="text-4xl font-bold text-rose-deep">
            {{ daysTogether || '??' }} <span class="text-lg font-medium">天</span>
          </p>
        </div>

        <!-- 设置按钮（右上角） -->
        <button 
          class="absolute top-4 right-4 p-2 rounded-full bg-white/50 hover:bg-white/80 transition-colors"
          title="背景设置"
          @click="showComingSoon('背景设置')"
        >
          <Settings class="w-5 h-5 text-text-secondary" />
        </button>
      </div>

      <!-- 功能入口网格 -->
      <div class="grid grid-cols-2 gap-4 mb-8">
        <!-- 时间线 -->
        <div 
          class="card flex flex-col items-center py-6 cursor-pointer hover:-translate-y-1 transition-transform"
          @click="showComingSoon('时间线')"
        >
          <div class="w-12 h-12 rounded-full bg-lavender flex items-center justify-center mb-3">
            <Calendar class="w-6 h-6 text-white" />
          </div>
          <span class="font-medium text-text-primary">时间线</span>
          <span class="text-xs text-text-secondary">我们的故事</span>
        </div>

        <!-- 写日记 -->
        <div 
          class="card flex flex-col items-center py-6 cursor-pointer hover:-translate-y-1 transition-transform"
          @click="showComingSoon('写日记')"
        >
          <div class="w-12 h-12 rounded-full bg-mint flex items-center justify-center mb-3">
            <PenLine class="w-6 h-6 text-text-primary" />
          </div>
          <span class="font-medium text-text-primary">写日记</span>
          <span class="text-xs text-text-secondary">记录小确幸</span>
        </div>
      </div>

      <!-- 底部：最近记录占位 -->
      <div class="card">
        <h3 class="font-medium text-text-primary mb-4 flex items-center gap-2">
          <Clock class="w-4 h-4 text-lavender-deep" />
          最近的小确幸
        </h3>
        <p class="text-center text-text-secondary/60 py-8">
          💌 还没有记录哦~ 快去写第一篇吧
        </p>
      </div>
    </div>

    <!-- 底部导航（后续迭代加更多 tab） -->
    <nav class="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-md border-t border-border px-6 py-4">
      <div class="max-w-md mx-auto flex justify-around">
        <button class="flex flex-col items-center text-rose-deep" @click="router.push('/home')">
          <Heart class="w-6 h-6 fill-rose-deep" />
          <span class="text-xs mt-1">首页</span>
        </button>
        <button class="flex flex-col items-center text-text-secondary" @click="showComingSoon('日记入口')">
          <PenLine class="w-6 h-6" />
          <span class="text-xs mt-1">日记</span>
        </button>
        <button class="flex flex-col items-center text-text-secondary" @click="showComingSoon('设置入口')">
          <Settings class="w-6 h-6" />
          <span class="text-xs mt-1">设置</span>
        </button>
      </div>
    </nav>
  </div>
</template>
