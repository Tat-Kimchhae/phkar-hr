<script setup lang="ts">
import dayjs from 'dayjs'
import type { AttendanceCorrection, Employee, OvertimeRecord } from '~/types'
import type { AttendanceCorrectionRequest } from '~/composables/useAttendance'
import { useDelayedPending } from '~/composables/useDelayedPending'
import { useNotify } from '~/composables/useNotify'
import { isRealApi } from '~/composables/useRealApi'

type InboxSection = 'mine' | 'review' | 'overtime'

const { t } = useI18n()
const notify = useNotify()
const { confirm } = useConfirm()
const auth = useAuthStore()
const api = useHrApi()
const realApi = isRealApi('attendance')
const section = ref<InboxSection>('mine')
const corrections = ref<AttendanceCorrection[]>([])
const reviewQueue = ref<AttendanceCorrection[]>([])
const overtime = ref<OvertimeRecord[]>([])
const employees = ref<Employee[]>([])
const total = ref(0)
const loading = ref(true)
const error = ref('')
const showSkeleton = useDelayedPending(computed(() => loading.value && !error.value))
const savingId = ref('')
const submitting = ref(false)
const formError = ref('')
const success = ref(false)
const rowErrors = reactive<Record<string, string>>({})
const workDate = ref(dayjs().format('YYYY-MM-DD'))
const requestedCheckIn = ref('')
const requestedCheckOut = ref('')
const reason = ref('')
const from = ref('')
const to = ref('')
const status = ref('')
const page = ref(1)
const pageSize = 20
const role = computed(() => auth.user?.role ?? '')
const canReview = computed(() => ['admin', 'hr', 'manager'].includes(role.value))
const canRequest = computed(() => Boolean(auth.user?.employeeId))
const pages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const statusOptions = computed(() => {
  const values = new Set(corrections.value.map((item: AttendanceCorrection) => item.status))
  if (status.value) values.add(status.value)
  return [...values].sort().map(value => ({ label: value, value }))
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    if (section.value === 'mine') {
      if (!auth.user?.employeeId) {
        corrections.value = []
        total.value = 0
        return
      }
      const result = await api.attendance.listMyCorrections({
        filters: {
          from: from.value || undefined,
          to: to.value || undefined,
          status: status.value || undefined,
        },
        page: page.value,
        limit: pageSize,
        sort: 'createdAt',
        sortDirection: 'desc',
      }, auth.user.employeeId)
      corrections.value = result.items
      total.value = result.total
    } else if (section.value === 'review') {
      if (!canReview.value) {
        reviewQueue.value = []
        total.value = 0
        return
      }
      const [result, employeePage] = await Promise.all([
        api.attendance.corrections.list({
          filters: { status: 'pending' },
          page: 1,
          limit: 100,
          sort: 'createdAt',
          sortDirection: 'desc',
        }),
        api.employees.employees.list({ sortBy: 'employeeNo' }),
      ])
      reviewQueue.value = result.items.filter((item: AttendanceCorrection) => item.employeeId !== auth.user?.employeeId)
      employees.value = employeePage.items
      total.value = result.total
    } else if (!realApi && canReview.value) {
      const result = await api.attendance.overtime.list({
        filters: { status: 'pending' },
        sortBy: 'workDate',
        sortDirection: 'desc',
      })
      overtime.value = result.items.filter((item: OvertimeRecord) => item.employeeId !== auth.user?.employeeId)
      total.value = result.total
    }
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : t('common.loadError')
  } finally {
    loading.value = false
  }
}

watch(section, () => {
  page.value = 1
  void load()
})
watch([from, to, status], () => {
  if (section.value !== 'mine') return
  if (page.value !== 1) page.value = 1
  else void load()
})
watch(page, () => {
  if (section.value === 'mine') void load()
})
onMounted(load)

function employeeById(id: string): Employee | null {
  return employees.value.find((item: Employee) => item.id === id) ?? null
}

function employeeName(id: string): string {
  const employee = employeeById(id)
  return employee ? `${employee.firstName} ${employee.lastName} (${employee.employeeNo})` : id
}

function toIsoDateTime(time: string): string | undefined {
  if (!time) return undefined
  const value = new Date(`${workDate.value}T${time}`)
  return Number.isNaN(value.getTime()) ? undefined : value.toISOString()
}

async function createRequest() {
  if (submitting.value || !auth.user?.employeeId) return
  formError.value = ''
  success.value = false
  submitting.value = true
  try {
    const request: AttendanceCorrectionRequest = {
      workDate: workDate.value,
      ...(toIsoDateTime(requestedCheckIn.value)
        ? { requestedCheckIn: toIsoDateTime(requestedCheckIn.value) }
        : {}),
      ...(toIsoDateTime(requestedCheckOut.value)
        ? { requestedCheckOut: toIsoDateTime(requestedCheckOut.value) }
        : {}),
      reason: reason.value.trim(),
    }
    await api.attendance.createCorrection(request, auth.user.employeeId)
    reason.value = ''
    requestedCheckIn.value = ''
    requestedCheckOut.value = ''
    success.value = true
    await load()
  } catch (cause) {
    formError.value = cause instanceof Error ? cause.message : t('common.saveError')
  } finally {
    submitting.value = false
  }
}

async function review(id: string, type: 'corrections' | 'overtime', decision: 'approved' | 'rejected', name: string) {
  if (!canReview.value || savingId.value) return
  if (decision === 'rejected') {
    await confirm({
      title: t('confirm.rejectTitle'),
      message: t('confirm.rejectMessage', { name }),
      confirmLabel: t('attendance.reject'),
      onConfirm: () => saveReview(id, type, decision),
    })
    return
  }
  await saveReview(id, type, decision)
}

async function saveReview(id: string, type: 'corrections' | 'overtime', decision: 'approved' | 'rejected') {
  if (!canReview.value || savingId.value) return
  rowErrors[id] = ''
  savingId.value = id
  try {
    if (type === 'corrections') {
      if (decision === 'approved') await api.attendance.approveCorrection(id)
      else await api.attendance.rejectCorrection(id)
    } else if (decision === 'approved') {
      await api.attendance.approveOvertime(id)
    } else {
      await api.attendance.rejectOvertime(id, '')
    }
    const messageKey = type === 'corrections'
      ? decision === 'approved' ? 'toast.correctionApproved' : 'toast.correctionRejected'
      : decision === 'approved' ? 'toast.overtimeApproved' : 'toast.overtimeRejected'
    notify.success(t(messageKey), undefined, `attendance-review:${type}:${id}`)
    await load()
  } catch (cause) {
    rowErrors[id] = cause instanceof Error ? cause.message : t('common.saveError')
    if (decision === 'rejected') throw cause
  } finally {
    savingId.value = ''
  }
}
</script>

<template>
  <section class="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
    <header class="border-b border-slate-200 p-5 dark:border-slate-800">
      <h2 class="text-lg font-semibold">{{ t('attendance.corrections') }}</h2>
      <p class="mt-1 text-sm text-slate-500">{{ t('attendance.correctionsDescription') }}</p>
      <p v-if="realApi" class="mt-1 text-xs text-slate-500">{{ t('attendance.overtimeUnavailable') }}</p>
      <nav class="mt-4 flex flex-wrap gap-2" :aria-label="t('attendance.corrections')">
        <button
          v-for="tab in [
            { key: 'mine' as const, label: 'myCorrections' },
            ...(canReview ? [{ key: 'review' as const, label: 'reviewInbox' }] : []),
            ...(!realApi && canReview ? [{ key: 'overtime' as const, label: 'overtime' }] : []),
          ]"
          :key="tab.key"
          type="button"
          class="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700"
          :class="section === tab.key ? '!border-emerald-600 !bg-emerald-50 !text-emerald-700 dark:!bg-emerald-950 dark:!text-emerald-300' : ''"
          @click="section = tab.key"
        >{{ t(`attendance.${tab.label}`) }}</button>
      </nav>
    </header>
    <div v-if="showSkeleton && !error" class="grid gap-4 p-5 lg:grid-cols-2" aria-hidden="true"><SkeletonCard v-for="item in 4" :key="item" /></div>
    <div v-else-if="error" role="alert" class="m-5 rounded-lg bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
      <p>{{ error }}</p><button class="mt-2 underline" @click="load">{{ t('common.retry') }}</button>
    </div>
    <template v-else-if="section === 'mine'">
      <form v-if="canRequest" class="grid gap-4 border-b border-slate-200 p-5 dark:border-slate-800 sm:grid-cols-2" @submit.prevent="createRequest">
        <label class="block"><span class="mb-1.5 block text-sm font-medium">{{ t('attendance.date') }}</span><input v-model="workDate" required type="date" class="attendance-control"></label>
        <label class="block"><span class="mb-1.5 block text-sm font-medium">{{ t('attendance.reason') }}</span><input v-model="reason" required maxlength="500" class="attendance-control"></label>
        <label class="block"><span class="mb-1.5 block text-sm font-medium">{{ t('attendance.requestedCheckIn') }}</span><input v-model="requestedCheckIn" type="time" class="attendance-control"></label>
        <label class="block"><span class="mb-1.5 block text-sm font-medium">{{ t('attendance.requestedCheckOut') }}</span><input v-model="requestedCheckOut" type="time" class="attendance-control"></label>
        <p v-if="formError" role="alert" class="text-sm text-red-600 sm:col-span-2">{{ formError }}</p>
        <p v-if="success" role="status" class="text-sm text-emerald-700 dark:text-emerald-400 sm:col-span-2">{{ t('attendance.correctionRequested') }}</p>
        <div class="flex justify-end sm:col-span-2"><button type="submit" :disabled="submitting" class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{{ submitting ? t('common.saving') : t('attendance.requestCorrection') }}</button></div>
      </form>
      <div class="grid gap-3 border-b border-slate-200 p-5 dark:border-slate-800 sm:grid-cols-3">
        <label class="flex items-center gap-2 text-sm"><span>{{ t('attendance.from') }}</span><input v-model="from" type="date" class="attendance-control min-w-0"></label>
        <label class="flex items-center gap-2 text-sm"><span>{{ t('attendance.to') }}</span><input v-model="to" type="date" class="attendance-control min-w-0"></label>
        <AppSelect v-model="status" :options="statusOptions" :placeholder="t('attendance.allStatuses')" clearable />
      </div>
      <div v-if="corrections.length === 0" class="p-8 text-center text-sm text-slate-500">{{ t('attendance.noMyCorrections') }}</div>
      <template v-else>
        <ul class="divide-y divide-slate-100 dark:divide-slate-800">
          <li v-for="item in corrections" :key="item.id" class="space-y-2 p-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h3 class="font-semibold">{{ item.workDate }}</h3>
              <AppStatusBadge :status="item.status" :label="t(`attendance.statuses.${item.status}`)" />
            </div>
            <p class="text-sm text-slate-600 dark:text-slate-300">{{ item.reason }}</p>
            <p class="text-xs text-slate-500">{{ t('attendance.requestedCheckIn') }}: {{ item.requestedCheckIn || t('common.notSet') }} · {{ t('attendance.requestedCheckOut') }}: {{ item.requestedCheckOut || t('common.notSet') }}</p>
          </li>
        </ul>
        <footer v-if="pages > 1" class="flex items-center justify-between border-t border-slate-200 p-4 text-sm dark:border-slate-800">
          <span>{{ t('attendance.pageOf', { page, pages }) }}</span>
          <div class="flex gap-2">
            <button class="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50 dark:border-slate-700" :disabled="page <= 1" @click="page--">{{ t('common.previous') }}</button>
            <button class="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50 dark:border-slate-700" :disabled="page >= pages" @click="page++">{{ t('common.next') }}</button>
          </div>
        </footer>
      </template>
    </template>
    <div v-else-if="section === 'review' && reviewQueue.length === 0" class="p-8 text-center text-sm text-slate-500">{{ t('attendance.noPendingCorrections') }}</div>
    <ul v-else-if="section === 'review'" class="divide-y divide-slate-100 dark:divide-slate-800">
      <li v-for="item in reviewQueue" :key="item.id" class="space-y-4 p-5">
        <div>
          <div class="flex items-center gap-3">
            <AppAvatar :employee="employeeById(item.employeeId)" size="sm" />
            <h3 class="font-semibold">{{ employeeName(item.employeeId) }} · {{ item.workDate }}</h3>
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ t('attendance.correctionReason') }}: {{ item.reason }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ item.requestedCheckIn || t('common.notSet') }} · {{ item.requestedCheckOut || t('common.notSet') }}</p>
        </div>
        <p v-if="rowErrors[item.id]" role="alert" class="text-sm text-red-600">{{ rowErrors[item.id] }}</p>
        <div class="flex justify-end gap-2">
          <button :disabled="Boolean(savingId)" class="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-50 dark:border-red-900 dark:text-red-400" @click="review(item.id, 'corrections', 'rejected', `${employeeName(item.employeeId)} · ${item.workDate}`)">{{ t('attendance.reject') }}</button>
          <button :disabled="Boolean(savingId)" class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="review(item.id, 'corrections', 'approved', `${employeeName(item.employeeId)} · ${item.workDate}`)">{{ t('attendance.approveCorrection') }}</button>
        </div>
      </li>
    </ul>
    <div v-else-if="section === 'overtime' && overtime.length === 0" class="p-8 text-center text-sm text-slate-500">{{ t('attendance.noPendingOvertime') }}</div>
    <ul v-else class="divide-y divide-slate-100 dark:divide-slate-800">
      <li v-for="item in overtime" :key="item.id" class="space-y-4 p-5">
        <div>
          <div class="flex items-center gap-3">
            <AppAvatar :employee="employeeById(item.employeeId)" size="sm" />
            <h3 class="font-semibold">{{ employeeName(item.employeeId) }} · {{ item.workDate }}</h3>
          </div>
          <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">{{ t('attendance.hoursCount', { hours: item.hours }) }}</p>
        </div>
        <p v-if="rowErrors[item.id]" role="alert" class="text-sm text-red-600">{{ rowErrors[item.id] }}</p>
        <div class="flex justify-end gap-2">
          <button :disabled="Boolean(savingId)" class="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-50 dark:border-red-900 dark:text-red-400" @click="review(item.id, 'overtime', 'rejected', `${employeeName(item.employeeId)} · ${item.workDate}`)">{{ t('attendance.reject') }}</button>
          <button :disabled="Boolean(savingId)" class="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" @click="review(item.id, 'overtime', 'approved', `${employeeName(item.employeeId)} · ${item.workDate}`)">{{ t('attendance.approveOvertime') }}</button>
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.attendance-control {
  width: 100%;
  border: 1px solid rgb(203 213 225);
  border-radius: 0.5rem;
  background: transparent;
  padding: 0.625rem 0.75rem;
  font-size: 0.875rem;
}
</style>
