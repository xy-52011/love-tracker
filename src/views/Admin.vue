<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Megaphone, Users, Heart, PenLine, Plus, Trash2, Eye, EyeOff } from 'lucide-vue-next'
import { isAdmin, getStats, getAnnouncements, createAnnouncement, updateAnnouncement, deleteAnnouncement } from '@/services/admin'
import type { AdminStats, Announcement } from '@/types'

const router = useRouter()

const authorized = ref(false)
const checking = ref(true)
const stats = ref<AdminStats>({ couples: 0, users: 0, memories: 0, announcements: 0 })
const list = ref<Announcement[]>([])
const error = ref('')
const loading = ref(false)

// 发布表单
const title = ref('')
const content = ref('')

function formatTime(s: string) {
  const d = new Date(s)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

async function load() {
  stats.value = await getStats()
  list.value = await getAnnouncements()
}

onMounted(async () => {
  try {
    authorized.value = await isAdmin()
    if (authorized.value) {
      await load()
    }
  } catch {
    authorized.value = false
  } finally {
    checking.value = false
  }
})

async function publish() {
  if (loading.value) return
  if (!title.value.trim() || !content.value.trim()) {
    error.value = '标题和内容都不能为空'
    return
  }
  loading.value = true
  error.value = ''
  try {
    await createAnnouncement(title.value.trim(), content.value.trim())
    title.value = ''
    content.value = ''
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '发布失败'
  } finally {
    loading.value = false
  }
}

async function toggle(ann: Announcement) {
  try {
    await updateAnnouncement(ann.id, { active: !ann.active })
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '更新失败'
  }
}

async function remove(id: string) {
  if (!confirm('确定删除这条公告吗？')) return
  try {
    await deleteAnnouncement(id)
    await load()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败'
  }
}
</script>

<template>
  <div class="min-h-screen px-6 pt-8 pb-12 max-w-md mx-auto">
    <button class="flex items-center gap-1 text-text-secondary hover:text-rose-deep mb-6" @click="router.push('/home')">
      <ArrowLeft class="w-4 h-4" /> 返回
    </button>

    <!-- 无权限 -->
    <div v-if="checking" class="text-center text-text-secondary py-20">检查权限中...</div>
    <div v-else-if="!authorized" class="text-center py-20">
      <div class="text-5xl mb-4">🔒</div>
      <h2 class="text-xl font-bold mb-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">无管理员权限</h2>
      <p class="text-text-secondary text-sm">只有管理员账号可以访问此页面</p>
    </div>

    <!-- 管理员后台 -->
    <template v-else>
      <h1 class="text-2xl font-bold mb-6 flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
        <Megaphone class="w-6 h-6" :style="{ color: 'var(--accent, #FF9FB5)' }" />
        管理员后台
      </h1>

      <!-- 统计看板 -->
      <div class="grid grid-cols-2 gap-4 mb-8">
        <div class="card text-center">
          <div class="w-10 h-10 mx-auto mb-2 rounded-full bg-rose/40 flex items-center justify-center">
            <Users class="w-5 h-5" :style="{ color: 'var(--accent, #FF9FB5)' }" />
          </div>
          <p class="text-3xl font-bold" :style="{ color: 'var(--accent, #FF9FB5)' }">{{ stats.couples }}</p>
          <p class="text-xs text-text-secondary">对情侣</p>
        </div>
        <div class="card text-center">
          <div class="w-10 h-10 mx-auto mb-2 rounded-full bg-lavender flex items-center justify-center">
            <Heart class="w-5 h-5 text-white" />
          </div>
          <p class="text-3xl font-bold text-lavender-deep">{{ stats.users }}</p>
          <p class="text-xs text-text-secondary">位用户</p>
        </div>
        <div class="card text-center">
          <div class="w-10 h-10 mx-auto mb-2 rounded-full bg-mint flex items-center justify-center">
            <PenLine class="w-5 h-5 text-text-primary" />
          </div>
          <p class="text-3xl font-bold text-mint">{{ stats.memories }}</p>
          <p class="text-xs text-text-secondary">条日记</p>
        </div>
        <div class="card text-center">
          <div class="w-10 h-10 mx-auto mb-2 rounded-full bg-peach flex items-center justify-center">
            <Megaphone class="w-5 h-5 text-text-primary" />
          </div>
          <p class="text-3xl font-bold text-peach">{{ stats.announcements }}</p>
          <p class="text-xs text-text-secondary">条公告</p>
        </div>
      </div>

      <!-- 发布公告 -->
      <div class="card mb-8">
        <h3 class="font-bold mb-3 flex items-center gap-2" :style="{ color: 'var(--text-primary, #3D3A45)' }">
          <Plus class="w-4 h-4" /> 发布全屏公告
        </h3>
        <input v-model="title" type="text" placeholder="公告标题" class="input-warm mb-3" />
        <textarea v-model="content" rows="4" placeholder="公告内容（所有用户全屏可见）" class="input-warm resize-none mb-3" />
        <p v-if="error" class="text-sm text-rose-deep mb-2">{{ error }}</p>
        <button class="btn-primary w-full flex items-center justify-center gap-2 disabled:opacity-50" :disabled="loading" @click="publish">
          {{ loading ? '发布中...' : '发布公告' }}
        </button>
      </div>

      <!-- 公告列表 -->
      <div class="card">
        <h3 class="font-bold mb-4" :style="{ color: 'var(--text-primary, #3D3A45)' }">已发布公告</h3>
        <div v-if="list.length === 0" class="text-center text-text-secondary/60 py-6">暂无公告</div>
        <div v-else class="space-y-3">
          <div v-for="a in list" :key="a.id" class="p-3 rounded-2xl bg-cream-dark/60">
            <div class="flex items-center gap-2 mb-1">
              <span class="font-medium text-sm" :style="{ color: 'var(--text-primary, #3D3A45)' }">{{ a.title }}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px]"
                    :class="a.active ? 'bg-mint/60' : 'bg-gray-200'">
                {{ a.active ? '生效中' : '已停用' }}
              </span>
              <span class="ml-auto text-xs text-text-secondary/60">{{ formatTime(a.created_at) }}</span>
            </div>
            <p class="text-sm text-text-secondary line-clamp-2 mb-2">{{ a.content }}</p>
            <div class="flex gap-2 justify-end">
              <button class="text-xs px-2 py-1 rounded-full bg-cream-dark text-text-secondary hover:bg-lavender" @click="toggle(a)">
                <EyeOff v-if="a.active" class="w-3.5 h-3.5 inline mr-1" />
                <Eye v-else class="w-3.5 h-3.5 inline mr-1" />
                {{ a.active ? '停用' : '启用' }}
              </button>
              <button class="text-xs px-2 py-1 rounded-full bg-cream-dark text-rose-deep hover:bg-rose/30" @click="remove(a.id)">
                <Trash2 class="w-3.5 h-3.5 inline mr-1" /> 删除
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
