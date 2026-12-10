<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { Mail, Lock, User, ArrowRight, MailCheck } from 'lucide-vue-next'
import { register, refreshProfile } from '@/services/auth'

const router = useRouter()

const nickname = ref('')
const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')
const needConfirm = ref(false)

async function handleRegister() {
  if (loading.value) return
  error.value = ''
  loading.value = true
  try {
    await register(email.value.trim(), password.value, nickname.value.trim())
    const state = await refreshProfile()
    if (state.userId) {
      router.push('/bind')
    } else {
      // 需要邮箱验证
      needConfirm.value = true
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : '注册失败，请重试'
    if (msg.includes('检查邮箱')) {
      needConfirm.value = true
    } else {
      error.value = msg
    }
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col justify-center px-6">
    <router-link to="/" class="self-start mb-8 text-text-secondary hover:text-rose-deep transition-colors">
      ← 返回
    </router-link>

    <!-- 已发送验证邮件 -->
    <div v-if="needConfirm" class="text-center">
      <div class="w-20 h-20 mx-auto mb-6 rounded-full bg-mint flex items-center justify-center shadow-card">
        <MailCheck class="w-10 h-10 text-text-primary" />
      </div>
      <h2 class="text-2xl font-bold mb-3" :style="{ color: 'var(--text-primary, #3D3A45)' }">验证邮件已发送 💌</h2>
      <p class="text-text-secondary mb-8 leading-relaxed">
        我们给 <span class="text-rose-deep font-medium">{{ email }}</span> 发了一封验证邮件，<br />
        点击邮件里的链接完成验证后即可登录。
      </p>
      <router-link to="/login" class="btn-primary inline-flex items-center justify-center gap-2 w-full">
        去登录
        <ArrowRight class="w-4 h-4" />
      </router-link>
    </div>

    <!-- 注册表单 -->
    <template v-else>
      <h2 class="text-2xl font-bold mb-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">创建情侣空间 💕</h2>
      <p class="text-text-secondary mb-8">先创建自己的账号，再邀请TA</p>

      <form @submit.prevent="handleRegister" class="space-y-4">
        <div class="relative">
          <User class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary/50" />
          <input
            v-model="nickname"
            type="text"
            required
            placeholder="给自己起个昵称"
            class="input-warm pl-12"
          />
        </div>
        <div class="relative">
          <Mail class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary/50" />
          <input
            v-model="email"
            type="email"
            required
            placeholder="邮箱地址"
            class="input-warm pl-12"
          />
        </div>
        <div class="relative">
          <Lock class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-secondary/50" />
          <input
            v-model="password"
            type="password"
            required
            minlength="6"
            placeholder="密码（至少6位）"
            class="input-warm pl-12"
          />
        </div>

        <p v-if="error" class="text-sm text-rose-deep text-center">{{ error }}</p>

        <button type="submit" :disabled="loading" class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50">
          {{ loading ? '注册中...' : '创建账号' }}
          <ArrowRight class="w-4 h-4" v-if="!loading" />
        </button>
      </form>

      <p class="text-center mt-6 text-sm text-text-secondary">
        已有账号？
        <router-link to="/login" class="text-rose-deep hover:underline">直接登录</router-link>
      </p>
    </template>
  </div>
</template>
