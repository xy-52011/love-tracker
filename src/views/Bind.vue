<script setup lang="ts">
import { ref, computed } from 'vue'
import { Users, Copy, Check, ArrowRight, Sparkles } from 'lucide-vue-next'
import { INVITE_CODE } from '@/config/app'

// TODO: 接入 Supabase 后，这里从后端获取邀请码
const myInviteCode = ref('')  // 6位邀请码
const partnerCode = ref('')
const copied = ref(false)
const stage = ref<'generate' | 'waiting' | 'enter'>('generate')

// 生成6位随机邀请码
function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < INVITE_CODE.length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  myInviteCode.value = code
  stage.value = 'waiting'
  
  // TODO: 接入 Supabase 后，这里要把邀请码写入 couples 表
  // await getSupabase().from('couples').insert({ invite_code: code })
}

async function copyCode() {
  if (!myInviteCode.value) return
  await navigator.clipboard.writeText(myInviteCode.value)
  copied.value = true
  setTimeout(() => copied.value = false, 2000)
}

function joinWithCode() {
  stage.value = 'enter'
}

async function handleBind() {
  // TODO: 接入 Supabase 后，校验对方邀请码并完成绑定
  // const { data, error } = await getSupabase()
  //   .from('couples')
  //   .select()
  //   .eq('invite_code', partnerCode.value.toUpperCase())
  //   .single()
  // if (error || !data) alert('邀请码无效')
  // else router.push('/home')
  
  alert('绑定功能待接入 Supabase（请先创建 .env.local 并执行 supabase/schema.sql）')
}

const canBind = computed(() => partnerCode.value.length === INVITE_CODE.length)
</script>

<template>
  <div class="min-h-screen flex flex-col justify-center px-6">
    <!-- 返回 -->
    <router-link to="/login" class="self-start mb-8 text-text-secondary hover:text-rose-deep transition-colors">
      ← 返回
    </router-link>

    <!-- 标题 -->
    <div class="text-center mb-10">
      <div class="w-20 h-20 mx-auto mb-4 rounded-full bg-lavender flex items-center justify-center shadow-card">
        <Users class="w-10 h-10 text-white" />
      </div>
      <h2 class="text-2xl font-bold text-text-primary mb-2">邀请TA 💌</h2>
      <p class="text-text-secondary">创建专属的双人空间，只有你们俩能看到</p>
    </div>

    <!-- 阶段1：生成邀请码 -->
    <div v-if="stage === 'generate'" class="text-center">
      <button @click="generateCode" class="btn-primary w-full flex items-center justify-center gap-2 text-lg">
        <Sparkles class="w-5 h-5" />
        生成我的邀请码
      </button>
      <p class="mt-6 text-sm text-text-secondary">或者</p>
      <button @click="joinWithCode" class="mt-3 text-rose-deep hover:underline">
        我有TA的邀请码 →
      </button>
    </div>

    <!-- 阶段2：显示邀请码等TA -->
    <div v-else-if="stage === 'waiting'" class="card text-center">
      <p class="text-text-secondary mb-4">把这串邀请码发给TA 👇</p>
      
      <div class="text-5xl font-bold tracking-[0.3em] text-rose-deep py-4 mb-6 bg-cream-dark rounded-2xl">
        {{ myInviteCode }}
      </div>
      
      <button @click="copyCode" class="btn-ghost w-full flex items-center justify-center gap-2 mb-4">
        <Check v-if="copied" class="w-4 h-4 text-mint" />
        <Copy v-else class="w-4 h-4" />
        {{ copied ? '已复制！' : '复制邀请码' }}
      </button>
      
      <button @click="joinWithCode" class="text-sm text-text-secondary hover:text-rose-deep">
        TA已经发我了？点这里输入TA的邀请码
      </button>
    </div>

    <!-- 阶段3：输入TA的邀请码 -->
    <div v-else class="space-y-4">
      <div class="relative">
        <input
          v-model="partnerCode"
          type="text"
          maxlength="6"
          placeholder="输入TA的6位邀请码"
          class="input-warm text-center text-2xl tracking-[0.3em] uppercase"
        />
      </div>
      <button 
        @click="handleBind" 
        :disabled="!canBind"
        class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
      >
        和TA绑定
        <ArrowRight class="w-4 h-4" />
      </button>
      <button @click="stage = 'waiting'" class="w-full text-sm text-text-secondary hover:text-rose-deep">
        ← 返回生成我的邀请码
      </button>
    </div>
  </div>
</template>
