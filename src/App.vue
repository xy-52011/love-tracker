<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useTheme } from '@/composables/useTheme'
import { getActiveAnnouncements } from '@/services/admin'
import { isSessionValid } from '@/services/auth'
import AnnouncementModal from '@/components/AnnouncementModal.vue'
import type { Announcement } from '@/types'

const { timeTheme, cssVars } = useTheme()

const isNight = computed(() => timeTheme.value.key === 'night')

const styleString = computed(() => {
  return Object.entries(cssVars.value)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ')
})

// ===== 全屏公告 =====
const currentAnnouncement = ref<Announcement | null>(null)

const READ_KEY = 'love-tracker:read-announcements'

function getReadIds(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function markRead(id: string) {
  const ids = getReadIds()
  if (!ids.includes(id)) {
    ids.push(id)
    localStorage.setItem(READ_KEY, JSON.stringify(ids))
  }
}

async function checkAnnouncements() {
  const loggedIn = await isSessionValid()
  if (!loggedIn) return

  const readIds = getReadIds()
  const list = await getActiveAnnouncements()
  const unread = list.find((a) => !readIds.includes(a.id))
  if (unread) {
    currentAnnouncement.value = unread
  }
}

function closeAnnouncement() {
  if (currentAnnouncement.value) {
    markRead(currentAnnouncement.value.id)
  }
  currentAnnouncement.value = null
}

onMounted(checkAnnouncements)
</script>

<template>
  <div
    class="min-h-screen"
    :class="{ 'is-night': isNight }"
    :style="styleString"
  >
    <RouterView />

    <!-- 全屏公告 -->
    <AnnouncementModal
      v-if="currentAnnouncement"
      :announcement="currentAnnouncement"
      @close="closeAnnouncement"
    />
  </div>
</template>
