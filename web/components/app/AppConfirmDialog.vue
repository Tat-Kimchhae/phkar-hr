<script setup lang="ts">
import AppTransition from '~/components/app/AppTransition.vue'
import { useConfirm, type ConfirmOptions } from '~/composables/useConfirm'

const { t } = useI18n()
const { state, cancel, accept } = useConfirm()
const cancelButton = ref<HTMLButtonElement | null>(null)
const dialog = ref<HTMLElement | null>(null)

watch(() => state.value.request, async (request: ConfirmOptions | null) => {
  if (request) {
    await nextTick()
    cancelButton.value?.focus()
  }
})

function onKeydown(event: KeyboardEvent) {
  if (!state.value.request) return
  if (event.key === 'Escape') {
    event.preventDefault()
    void cancel()
    return
  }
  if (event.key !== 'Tab') return

  const focusable = dialog.value?.querySelectorAll<HTMLElement>(
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )
  if (!focusable?.length) {
    event.preventDefault()
    dialog.value?.focus()
    return
  }

  const first = focusable[0]!
  const last = focusable[focusable.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}
</script>

<template>
  <AppTransition name="motion-dialog">
    <div
      v-if="state.request"
      class="fixed inset-0 z-[100] grid place-items-center bg-slate-950/50 p-4"
      @click.self="cancel"
      @keydown="onKeydown"
    >
      <section
        ref="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="app-confirm-title"
        aria-describedby="app-confirm-message"
        :aria-busy="state.loading"
        tabindex="-1"
        class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-950"
      >
        <h2 id="app-confirm-title" class="text-lg font-semibold text-slate-900 dark:text-white">
          {{ state.request.title }}
        </h2>
        <p id="app-confirm-message" class="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {{ state.request.message }}
        </p>
        <p v-if="state.error" role="alert" class="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {{ state.error }}
        </p>
        <div class="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            ref="cancelButton"
            type="button"
            :disabled="state.loading"
            class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
            @click="cancel"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            :disabled="state.loading"
            class="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60"
            :class="state.request.variant === 'primary' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'"
            @click="accept"
          >
            {{ state.loading ? t('common.saving') : state.request.confirmLabel }}
          </button>
        </div>
      </section>
    </div>
  </AppTransition>
</template>
