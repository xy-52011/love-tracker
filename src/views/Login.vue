<script setup lang="ts">
import { ref } from 'vue'
import { Mail, Lock, ArrowRight } from 'lucide-vue-next'

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function handleLogin() {
  error.value = ''
  loading.value = true
  // TODO: 接入 Supabase Auth
  // const { error: err } = await getSupabase().auth.signInWithPassword({
  //   email: email.value,
  //   password: password.value,
  // })
  // if (err) error.value = err.message
  // else router.push('/home')
  
  // 临时占位
  setTimeout(() => {
    loading.value = false
    alert('登录功能待接入 Supabase')
  }, 500)
}
</script>

<template>
  <div class="min-h-screen flex flex-col justify-center px-6">
    <!-- 返回 -->
    <router-link to="/" class="self-start mb-8 text-text-secondary hover:text-rose-deep transition-colors">
      ← 返回
    </router-link>

    <!-- 标题 -->
    <h2 class="text-2xl font-bold text-text-primary mb-2">欢迎回来 💖</h2>
    <p class="text-text-secondary mb-8">输入账号继续记录你们的故事</p>

    <!-- 表单 -->
    <form @submit.prevent="handleLogin" class="space-y-4">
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
          placeholder="密码"
          class="input-warm pl-12"
        />
      </div>

      <p v-if="error" class="text-sm text-rose-deep text-center">{{ error }}</p>

      <button type="submit" :disabled="loading" class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50">
        {{ loading ? '登录中...' : '登录' }}
        <ArrowRight class="w-4 h-4" />
      </button>
    </form>

    <p class="text-center mt-6 text-sm text-text-secondary">
      还没有账号？
      <router-link to="/register" class="text-rose-deep hover:underline">立即注册</router-link>
    </p>
  </div>
</template>
