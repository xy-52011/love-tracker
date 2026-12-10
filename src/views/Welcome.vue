<script setup lang="ts">
import { Heart, Sparkles } from 'lucide-vue-next'
import { APP_INFO } from '@/config/app'
import ThemeHeader from '@/components/ThemeHeader.vue'
import { useTheme } from '@/composables/useTheme'

const { greetingPrimary, greetingSecondary } = useTheme()
</script>

<template>
  <div class="min-h-screen flex flex-col items-center justify-center px-6 relative">
    <!-- 顶部主题条（时钟 + 季节 + 飘落粒子） -->
    <ThemeHeader />

    <!-- 主内容 -->
    <div class="z-10 flex flex-col items-center">
      <!-- 问候语（节日优先，自动切换） -->
      <div class="greeting text-center mb-8">
        <p class="text-2xl font-bold mb-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          {{ greetingPrimary }}
        </p>
        <p class="text-sm opacity-70">{{ greetingSecondary }}</p>
      </div>

      <!-- Logo + Slogan -->
      <div class="text-center mb-10">
        <div class="logo-circle w-24 h-24 mx-auto mb-6 rounded-full flex items-center justify-center shadow-card animate-pulse-slow"
             :style="{ background: 'var(--accent, #FF9FB5)' }">
          <Heart class="w-12 h-12 text-white fill-white" />
        </div>
        <h1 class="text-3xl font-bold mb-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          {{ APP_INFO.name }}
        </h1>
        <p class="opacity-70 flex items-center gap-2 justify-center">
          <Sparkles class="w-4 h-4" :style="{ color: 'var(--accent, #FF9FB5)' }" />
          {{ APP_INFO.slogan }}
          <Sparkles class="w-4 h-4" :style="{ color: 'var(--accent, #FF9FB5)' }" />
        </p>
      </div>

      <!-- 按钮区 -->
      <div class="w-full max-w-xs space-y-4">
        <router-link to="/register" class="btn-primary block text-center w-full">
          创建情侣空间
        </router-link>
        <router-link to="/login" class="btn-ghost block text-center w-full">
          已有账号 · 登录
        </router-link>
      </div>

      <!-- 底部小字 -->
      <p class="mt-16 text-sm opacity-50">
        💞 所有数据仅你和TA可见 · 完全私密
      </p>
    </div>
  </div>
</template>

<style scoped>
@keyframes pulse-slow {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}
.animate-pulse-slow {
  animation: pulse-slow 3s ease-in-out infinite;
}
.greeting {
  animation: fade-in-up 0.8s ease-out;
}
@keyframes fade-in-up {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
.logo-circle {
  transition: background 1.2s ease;
}
</style>
