<script setup lang="ts">
const props = defineProps<{
  status: string
  label: string
}>()

const tone = computed(() => {
  if (['active', 'approved', 'completed', 'on_time', 'present', 'valid', 'paid'].includes(props.status)) return 'success'
  if (['pending', 'late', 'processing'].includes(props.status)) return 'warning'
  if (['rejected', 'terminated', 'absent', 'failed', 'expired'].includes(props.status)) return 'danger'
  if (['on_leave'].includes(props.status)) return 'info'
  return 'neutral'
})
</script>

<template>
  <span
    class="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium"
    :class="{
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300': tone === 'success',
      'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300': tone === 'warning',
      'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300': tone === 'danger',
      'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300': tone === 'info',
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300': tone === 'neutral',
    }"
  >
    {{ label }}
  </span>
</template>
