<script setup lang="ts">
import { computed } from 'vue'
import { useTheme } from '@/composables/useTheme'

const { timeTheme, cssVars } = useTheme()

const isNight = computed(() => timeTheme.value.key === 'night')

const styleString = computed(() => {
  return Object.entries(cssVars.value)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ')
})
</script>

<template>
  <div
    class="min-h-screen"
    :class="{ 'is-night': isNight }"
    :style="styleString"
  >
    <RouterView />
  </div>
</template>
