<script setup lang="ts">
import { z } from 'zod'
import { homeFor, useAuthStore } from '~/stores/auth'

definePageMeta({
  layout: false,
})

const { t } = useI18n()
const notify = useNotify()
const auth = useAuthStore()
const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const currentPasswordError = ref('')
const newPasswordError = ref('')
const confirmPasswordError = ref('')
const isSubmitting = ref(false)
const mustChangePassword = computed(() => auth.session?.mustChangePassword ?? false)

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
  confirmPassword: z.string().min(1),
}).superRefine((value, context) => {
  if (value.newPassword !== value.confirmPassword) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['confirmPassword'],
      message: 'passwordMismatch',
    })
  }
})

async function submitChangePassword() {
  currentPasswordError.value = ''
  newPasswordError.value = ''
  confirmPasswordError.value = ''

  const result = changePasswordSchema.safeParse({
    currentPassword: currentPassword.value,
    newPassword: newPassword.value,
    confirmPassword: confirmPassword.value,
  })

  if (!result.success) {
    for (const issue of result.error.issues) {
      if (issue.path[0] === 'currentPassword') currentPasswordError.value = t('auth.currentPasswordRequired')
      if (issue.path[0] === 'newPassword') newPasswordError.value = t('auth.passwordTooShort')
      if (issue.path[0] === 'confirmPassword') {
        confirmPasswordError.value = issue.message === 'passwordMismatch'
          ? t('auth.passwordMismatch')
          : t('auth.confirmPasswordRequired')
      }
    }
    notify.error(t('toast.validationFailed'), undefined, 'auth-change-password-validation')
    return
  }

  isSubmitting.value = true
  try {
    const success = await auth.changePassword(result.data.currentPassword, result.data.newPassword)
    if (!success) {
      currentPasswordError.value = t('auth.currentPasswordIncorrect')
      return
    }

    const role = auth.user?.role
    if (!role) throw new Error('Password changed without an authenticated session.')

    notify.success(t('auth.passwordChanged'), undefined, 'auth-password-changed')
    await navigateTo(homeFor(role), { replace: true })
  } catch {
    notify.error(t('toast.requestFailed'), undefined, 'auth-change-password-failed')
  } finally {
    isSubmitting.value = false
  }
}

async function cancelChangePassword() {
  if (mustChangePassword.value) return
  const role = auth.user?.role
  if (role) await navigateTo(homeFor(role))
}
</script>

<template>
  <UApp>
    <main class="grid min-h-screen place-items-center bg-slate-50 px-4 py-10 dark:bg-slate-900">
      <div class="w-full max-w-md">
        <div class="mb-7 text-center">
          <div class="mx-auto grid size-12 place-items-center rounded-xl bg-emerald-600 text-xl font-bold text-white">P</div>
          <h1 class="mt-4 text-2xl font-bold text-slate-900 dark:text-white">{{ t('auth.changePasswordTitle') }}</h1>
        </div>

        <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <p v-if="mustChangePassword" class="mb-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
            {{ t('auth.mustChangePassword') }}
          </p>

          <form class="space-y-4" @submit.prevent="submitChangePassword">
            <div>
              <label for="current-password" class="mb-1.5 block text-sm font-medium">{{ t('auth.currentPassword') }}</label>
              <input
                id="current-password"
                v-model="currentPassword"
                type="password"
                autocomplete="current-password"
                required
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900"
              >
              <p v-if="currentPasswordError" role="alert" class="mt-1 text-sm text-red-600 dark:text-red-400">{{ currentPasswordError }}</p>
            </div>
            <div>
              <label for="new-password" class="mb-1.5 block text-sm font-medium">{{ t('auth.newPassword') }}</label>
              <input
                id="new-password"
                v-model="newPassword"
                type="password"
                autocomplete="new-password"
                required
                minlength="8"
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900"
              >
              <p v-if="newPasswordError" role="alert" class="mt-1 text-sm text-red-600 dark:text-red-400">{{ newPasswordError }}</p>
            </div>
            <div>
              <label for="confirm-password" class="mb-1.5 block text-sm font-medium">{{ t('auth.confirmPassword') }}</label>
              <input
                id="confirm-password"
                v-model="confirmPassword"
                type="password"
                autocomplete="new-password"
                required
                class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 dark:border-slate-700 dark:bg-slate-900"
              >
              <p v-if="confirmPasswordError" role="alert" class="mt-1 text-sm text-red-600 dark:text-red-400">{{ confirmPasswordError }}</p>
            </div>
            <div class="space-y-3">
              <button
                type="submit"
                :disabled="isSubmitting"
                class="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {{ isSubmitting ? t('auth.changingPassword') : t('auth.changePassword') }}
              </button>
              <button
                v-if="!mustChangePassword"
                type="button"
                class="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
                @click="cancelChangePassword"
              >
                {{ t('common.cancel') }}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  </UApp>
</template>
