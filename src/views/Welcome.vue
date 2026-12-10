<script setup lang="ts">
import { Heart, Sparkles } from 'lucide-vue-next'
import { APP_INFO } from '@/config/app'
</script>

<template>
  <div class="min-h-screen flex flex-col items-center justify-center px-6">
    <!-- Logo + Slogan -->
    <div class="text-center mb-12">
      <div class="w-24 h-24 mx-auto mb-6 rounded-full bg-rose flex items-center justify-center shadow-card animate-pulse-slow">
        <Heart class="w-12 h-12 text-white fill-white" />
      </div>
      <h1 class="text-3xl font-bold text-text-primary mb-2">{{ APP_INFO.name }}</h1>
      <p class="text-text-secondary flex items-center gap-2">
        <Sparkles class="w-4 h-4 text-rose-deep" />
        {{ APP_INFO.slogan }}
        <Sparkles class="w-4 h-4 text-rose-deep" />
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
    <p class="mt-16 text-sm text-text-secondary/60">
      💞 所有数据仅你和TA可见 · 完全私密
    </p>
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
</style>
