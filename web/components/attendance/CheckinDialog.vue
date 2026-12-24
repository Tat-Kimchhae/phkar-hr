<script setup lang="ts">
import dayjs from 'dayjs'
import AppTransition from '~/components/app/AppTransition.vue'
import { useNotify } from '~/composables/useNotify'
import type { AttendanceGpsPosition } from '~/composables/useAttendance'
import { extractApiMessage } from '~/utils/apiError'

const props = defineProps<{
  open: boolean
  action: 'check-in' | 'check-out'
}>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { t } = useI18n()
const notify = useNotify()
const api = useHrApi()
const auth = useAuthStore()
const saving = ref(false)
const error = ref('')
const accuracyM = ref<number | null>(null)
const success = ref(false)

function readApiError(cause: unknown): string {
  if (typeof cause === 'object' && cause !== null && 'data' in cause) {
    const message = extractApiMessage(cause.data)
    if (message) return message
  }
  return cause instanceof Error ? cause.message : t('common.saveError')
}

function friendlyApiError(cause: unknown): string {
  const message = readApiError(cause)
  const lowerMessage = message.toLowerCase()
  if (lowerMessage.includes('accuracy')) {
    return `${t('attendance.poorAccuracy')} ${message}`
  }
  if (lowerMessage.includes('geofence') || lowerMessage.includes('outside') || lowerMessage.includes('radius')) {
    return `${t('attendance.outsideGeofence')} ${message}`
  }
  return message
}

function geolocationErrorMessage(cause: unknown): string {
  if (typeof cause !== 'object' || cause === null || !('code' in cause)) {
    return t('attendance.locationUnavailable')
  }

  if (cause.code === 1) return t('attendance.locationDenied')
  if (cause.code === 2) return t('attendance.locationUnavailable')
  if (cause.code === 3) return t('attendance.locationTimeout')
  return t('attendance.locationUnavailable')
}

function isGeolocationError(cause: unknown): boolean {
  return typeof cause === 'object'
    && cause !== null
    && 'code' in cause
    && typeof cause.code === 'number'
    && [1, 2, 3].includes(cause.code)
}

function getBrowserPosition(): Promise<AttendanceGpsPosition> {
  if (!navigator.geolocation) {
    return Promise.reject(new Error(t('attendance.locationUnavailable')))
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracyM: coords.accuracy,
      }),
      reject,
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    )
  })
}

async function submit() {
  if (saving.value || !auth.user?.employeeId) return

  saving.value = true
  error.value = ''
  success.value = false
  accuracyM.value = null
  try {
    const position = await getBrowserPosition()
    accuracyM.value = position.accuracyM
    const workDate = dayjs().format('YYYY-MM-DD')
    if (props.action === 'check-in') {
      await api.attendance.checkIn(auth.user.employeeId, workDate, position)
    } else {
      await api.attendance.checkOut(auth.user.employeeId, workDate, position)
    }
    success.value = true
    notify.success(
      t(props.action === 'check-in' ? 'attendance.checkinSaved' : 'attendance.checkoutSaved'),
      undefined,
      `attendance-${props.action}:${auth.user.employeeId}:${workDate}`,
    )
    emit('saved')
  } catch (cause) {
    error.value = cause instanceof Error && cause.message === t('attendance.locationUnavailable')
      ? cause.message
      : isGeolocationError(cause)
        ? geolocationErrorMessage(cause)
        : friendlyApiError(cause)
  } finally {
    saving.value = false
  }
}

watch(() => props.open, (isOpen: boolean) => {
  if (isOpen) {
    error.value = ''
    success.value = false
    accuracyM.value = null
  }
})
</script>

<template>
  <AppTransition name="motion-dialog">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      :aria-label="t(action === 'check-in' ? 'attendance.checkIn' : 'attendance.checkOut')"
    >
      <section class="w-full max-w-xl rounded-xl bg-white p-6 shadow-xl dark:bg-slate-950">
        <header class="flex items-start justify-between gap-4">
          <div>
            <h2 class="text-xl font-semibold">{{ t(action === 'check-in' ? 'attendance.checkIn' : 'attendance.checkOut') }}</h2>
            <p class="mt-1 text-sm text-slate-500">{{ t('attendance.gpsNotice') }}</p>
          </div>
          <button type="button" class="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" :aria-label="t('common.cancel')" @click="emit('close')">×</button>
        </header>
        <div class="mt-5 space-y-4">
          <div v-if="error" role="alert" class="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{{ error }}</div>
          <div v-if="success" role="status" class="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
            {{ t(action === 'check-in' ? 'attendance.checkinSaved' : 'attendance.checkoutSaved') }}
          </div>
          <p v-if="accuracyM !== null" class="text-sm text-slate-600 dark:text-slate-300">
            {{ t('attendance.accuracyReported', { accuracy: accuracyM }) }}
          </p>
        </div>
        <footer class="mt-6 flex justify-end gap-2">
          <button type="button" class="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700" @click="emit('close')">{{ t('common.cancel') }}</button>
          <button type="button" :disabled="saving" class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="submit">
            {{ saving ? t('attendance.gettingLocation') : t(action === 'check-in' ? 'attendance.captureAndCheckIn' : 'attendance.captureAndCheckOut') }}
          </button>
        </footer>
      </section>
    </div>
  </AppTransition>
</template>
