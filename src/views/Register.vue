<script setup lang="ts">
import { ref } from 'vue'
import { Mail, Lock, User, ArrowRight } from 'lucide-vue-next'

const nickname = ref('')
const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function handleRegister() {
  error.value = ''
  loading.value = true
  // TODO: 接入 Supabase Auth
  // const { data, error: err } = await getSupabase().auth.signUp({
  //   email: email.value,
  //   password: password.value,
  //   options: { data: { nickname: nickname.value } },
  // })
  // if (err) error.value = err.message
  // else router.push('/bind')
  
  // 临时占位
  setTimeout(() => {
    loading.value = false
    alert('注册功能待接入 Supabase')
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
    <h2 class="text-2xl font-bold text-text-primary mb-2">创建情侣空间 💕</h2>
    <p class="text-text-secondary mb-8">先创建自己的账号，再邀请TA</p>

    <!-- 表单 -->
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
        <ArrowRight class="w-4 h-4" />
      </button>
    </form>

    <p class="text-center mt-6 text-sm text-text-secondary">
      已有账号？
      <router-link to="/login" class="text-rose-deep hover:underline">直接登录</router-link>
    </p>
  </div>
</template>
