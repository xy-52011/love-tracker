<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Heart, Lock, Users, Send, Trash2, ArrowLeft } from 'lucide-vue-next'
import { getAuthState, getPartnerProfile } from '@/services/auth'
import { createMemory, getTimeline, deleteMemory, subscribeToMemories, MOOD_OPTIONS } from '@/services/diary'
import type { Memory, Profile } from '@/types'

const router = useRouter()

const content = ref('')
const visibility = ref<'private' | 'shared'>('shared')
const mood = ref<string>('sweet')
const submitting = ref(false)
const error = ref('')
const list = ref<Memory[]>([])
const partner = ref<Profile | null>(null)
const loading = ref(true)

let unsubscribe: (() => void) | null = null

const myUserId = computed(() => getAuthState().userId)
const myNickname = computed(() => getAuthState().nickname || '我')

function authorName(m: Memory) {
  return m.author_id === myUserId.value ? myNickname.value : (partner.value?.nickname || 'TA')
}

function formatTime(s: string) {
  const d = new Date(s)
  const now = new Date()
  const sameDay = d.toDateString() === now.toDateString()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  if (sameDay) return `今天 ${hh}:${mm}`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

function moodEmoji(v: string | null) {
  const hit = MOOD_OPTIONS.find((o) => o.value === v)
  return hit ? hit.emoji : ''
}

async function loadList() {
  list.value = await getTimeline()
}

onMounted(async () => {
  const state = getAuthState()
  partner.value = await getPartnerProfile()
  await loadList()
  loading.value = false

  if (state.coupleId) {
    unsubscribe = subscribeToMemories(state.coupleId, (memory) => {
      if (!list.value.some((m) => m.id === memory.id)) {
        list.value = [memory, ...list.value]
      }
    })
  }
})

onUnmounted(() => { unsubscribe?.() })

async function submit() {
  if (submitting.value) return
  if (!content.value.trim()) {
    error.value = '写点什么再发布吧~'
    return
  }
  submitting.value = true
  error.value = ''
  try {
    const memory = await createMemory({
      content: content.value.trim(),
      visibility: visibility.value,
      mood: mood.value,
    })
    if (!list.value.some((m) => m.id === memory.id)) {
      list.value = [memory, ...list.value]
    }
    content.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发布失败'
  } finally {
    submitting.value = false
  }
}

async function remove(id: string) {
  if (!confirm('确定删除这条记录吗？')) return
  try {
    await deleteMemory(id)
    list.value = list.value.filter((m) => m.id !== id)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败'
  }
}
</script>

<template>
  <div class="min-h-screen px-6 pt-8 pb-12 max-w-md mx-auto">
    <!-- 顶部 -->
    <button class="flex items-center gap-1 text-text-secondary hover:text-rose-deep mb-6" @click="router.push('/home')">
      <ArrowLeft class="w-4 h-4" />
      返回双人世界
    </button>

    <h1 class="text-2xl font-bold mb-1 flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
      <Heart class="w-6 h-6" style="color: var(--accent, #FF9FB5); fill: var(--accent, #FF9FB5)" />
      我们的时间线
    </h1>
    <p class="text-text-secondary mb-6 text-sm">记录每一个值得记住的瞬间</p>

    <!-- 写日记卡片 -->
    <div class="card mb-8">
      <textarea
        v-model="content"
        rows="4"
        placeholder="今天和TA发生了什么小确幸？"
        class="input-warm resize-none mb-3"
      />

      <!-- 心情选择 -->
      <div class="flex flex-wrap gap-2 mb-3">
        <button
          v-for="m in MOOD_OPTIONS"
          :key="m.value"
          class="px-3 py-1.5 rounded-full text-sm transition-all"
          :class="mood === m.value ? 'bg-rose-deep text-white' : 'bg-cream-dark text-text-secondary'"
          @click="mood = m.value"
        >
          {{ m.emoji }} {{ m.label }}
        </button>
      </div>

      <!-- 可见范围 -->
      <div class="flex gap-2 mb-4">
        <button
          class="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-sm transition-all"
          :class="visibility === 'shared' ? 'bg-mint/80 text-text-primary font-medium' : 'bg-cream-dark text-text-secondary'"
          @click="visibility = 'shared'"
        >
          <Users class="w-4 h-4" /> 共同可见
        </button>
        <button
          class="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-2xl text-sm transition-all"
          :class="visibility === 'private' ? 'bg-lavender/80 text-text-primary font-medium' : 'bg-cream-dark text-text-secondary'"
          @click="visibility = 'private'"
        >
          <Lock class="w-4 h-4" /> 仅自己
        </button>
      </div>

      <p v-if="error" class="text-sm text-rose-deep mb-2">{{ error }}</p>

      <button class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50"
              :disabled="submitting" @click="submit">
        {{ submitting ? '发布中...' : '发布' }}
        <Send class="w-4 h-4" v-if="!submitting" />
      </button>
    </div>

    <!-- 时间线列表 -->
    <div v-if="loading" class="text-center text-text-secondary py-8">加载中...</div>
    <div v-else-if="list.length === 0" class="text-center text-text-secondary/60 py-12">
      💌 还没有记录，写下第一篇吧~
    </div>
    <div v-else class="space-y-4">
      <div v-for="m in list" :key="m.id" class="card">
        <div class="flex items-center gap-2 mb-2">
          <span class="font-medium text-sm" :style="{ color: 'var(--text-primary, #3D3A45)' }">{{ authorName(m) }}</span>
          <span class="text-sm">{{ moodEmoji(m.mood) }}</span>
          <span class="px-2 py-0.5 rounded-full text-[10px]"
                :class="m.visibility === 'private' ? 'bg-lavender/50' : 'bg-mint/60'">
            {{ m.visibility === 'private' ? '仅自己' : '共同' }}
          </span>
          <span class="ml-auto text-xs text-text-secondary/60">{{ formatTime(m.created_at) }}</span>
        </div>
        <p class="text-text-primary whitespace-pre-wrap break-words">{{ m.content }}</p>
        <div v-if="m.author_id === myUserId" class="flex justify-end mt-2">
          <button class="text-text-secondary/50 hover:text-rose-deep p-1" @click="remove(m.id)">
            <Trash2 class="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
