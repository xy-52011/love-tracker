<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Send, Heart } from 'lucide-vue-next'
import { getAuthState, getPartnerProfile } from '@/services/auth'
import { getMessages, sendMessage, subscribeToMessages } from '@/services/chat'
import type { Message, Profile } from '@/types'

const router = useRouter()

const list = ref<Message[]>([])
const input = ref('')
const sending = ref(false)
const error = ref('')
const loading = ref(true)
const partner = ref<Profile | null>(null)

const listEl = ref<HTMLDivElement | null>(null)

let unsubscribe: (() => void) | null = null

const myUserId = computed(() => getAuthState().userId)

function isMine(m: Message) {
  return m.sender_id === myUserId.value
}

function formatTime(s: string) {
  const d = new Date(s)
  const now = new Date()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  if (d.toDateString() === now.toDateString()) return `今天 ${hh}:${mm}`
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

function scrollToBottom() {
  nextTick(() => {
    listEl.value?.scrollTo({ top: listEl.value.scrollHeight, behavior: 'smooth' })
  })
}

async function load() {
  list.value = await getMessages()
  loading.value = false
  scrollToBottom()
}

onMounted(async () => {
  const state = getAuthState()
  partner.value = await getPartnerProfile()
  await load()

  if (state.coupleId) {
    unsubscribe = subscribeToMessages(state.coupleId, (msg) => {
      if (!list.value.some((m) => m.id === msg.id)) {
        list.value.push(msg)
        scrollToBottom()
      }
    })
  }
})

onUnmounted(() => { unsubscribe?.() })

async function send() {
  if (sending.value) return
  const text = input.value.trim()
  if (!text) return
  sending.value = true
  error.value = ''
  try {
    const msg = await sendMessage(text)
    if (!list.value.some((m) => m.id === msg.id)) {
      list.value.push(msg)
      scrollToBottom()
    }
    input.value = ''
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发送失败'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="h-screen flex flex-col max-w-md mx-auto">
    <!-- 顶部栏 -->
    <header class="flex items-center gap-3 px-5 py-4 border-b border-border bg-white/60 backdrop-blur-md sticky top-0 z-10">
      <button class="p-1 text-text-secondary hover:text-rose-deep" @click="router.push('/home')">
        <ArrowLeft class="w-5 h-5" />
      </button>
      <div class="flex items-center gap-2">
        <div class="w-9 h-9 rounded-full flex items-center justify-center"
             :style="{ background: 'var(--accent-soft, #FFD6E0)' }">
          <Heart class="w-4 h-4" :style="{ color: 'var(--accent, #FF9FB5)', fill: 'var(--accent, #FF9FB5)' }" />
        </div>
        <div>
          <p class="font-semibold text-sm" :style="{ color: 'var(--text-primary, #3D3A45)' }">
            {{ partner?.nickname || 'TA' }}
          </p>
          <p class="text-xs text-text-secondary">在线聊天</p>
        </div>
      </div>
    </header>

    <!-- 消息列表 -->
    <div ref="listEl" class="flex-1 overflow-y-auto px-4 py-4 space-y-3">
      <div v-if="loading" class="text-center text-text-secondary py-10">加载中...</div>
      <div v-else-if="list.length === 0" class="text-center text-text-secondary/60 py-16">
        💬 还没有聊天，发一条消息给TA吧~
      </div>
      <template v-else>
        <div v-for="m in list" :key="m.id" class="flex" :class="isMine(m) ? 'justify-end' : 'justify-start'">
          <div class="max-w-[75%]">
            <div class="px-4 py-2.5 rounded-2xl text-sm break-words"
                 :class="isMine(m) ? 'rounded-br-md text-white' : 'rounded-bl-md bg-white text-text-primary'"
                 :style="isMine(m) ? { background: 'var(--accent, #FF9FB5)' } : {}">
              {{ m.content }}
            </div>
            <p class="text-[10px] text-text-secondary/60 mt-1" :class="isMine(m) ? 'text-right' : 'text-left'">
              {{ formatTime(m.created_at) }}
            </p>
          </div>
        </div>
      </template>
    </div>

    <!-- 输入区 -->
    <div class="px-4 py-3 border-t border-border bg-white/70 backdrop-blur-md sticky bottom-0">
      <p v-if="error" class="text-xs text-rose-deep mb-2">{{ error }}</p>
      <div class="flex items-center gap-2">
        <input
          v-model="input"
          type="text"
          placeholder="说点什么..."
          class="input-warm flex-1"
          @keyup.enter="send"
        />
        <button
          class="w-11 h-11 rounded-full flex items-center justify-center shrink-0 disabled:opacity-50"
          :style="{ background: 'var(--accent, #FF9FB5)' }"
          :disabled="sending || !input.trim()"
          @click="send"
        >
          <Send class="w-5 h-5 text-white" />
        </button>
      </div>
    </div>
  </div>
</template>
