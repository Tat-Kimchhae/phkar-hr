import type {
  AttendanceCorrection,
  AttendanceLog,
  AttendanceLocation,
  OvertimeRecord,
} from '~/types'
import { useRestApi } from './useRestApi'
import { isRealApi } from './useRealApi'

export type AttendanceGpsPosition = {
  latitude: number
  longitude: number
  accuracyM: number
}

export type AttendanceCorrectionRequest = {
  workDate: string
  requestedCheckIn?: string
  requestedCheckOut?: string
  reason: string
}

export type AttendanceDaySummary = {
  employee: import('~/types').Employee
  status: 'on_time' | 'late' | 'absent' | 'on_leave' | 'not_scheduled'
  checkIn: string | null
}

export type AttendanceMonthSummary = {
  employee: import('~/types').Employee
  onTime: number
  late: number
  absent: number
  onLeave: number
  workedHours: number
}

export function useAttendance() {
  const { t } = useI18n()
  const realApi = isRealApi('attendance')
  const logs = useRestApi<AttendanceLog>('attendance-logs')
  const myLogs = useRestApi<AttendanceLog>('attendance-my-logs')
  const corrections = useRestApi<AttendanceCorrection>('attendance-corrections')
  const myCorrections = useRestApi<AttendanceCorrection>('attendance-my-corrections')
  const overtime = useRestApi<OvertimeRecord>('overtime-records')

  async function recordGpsAction(
    action: 'check-in' | 'check-out',
    employeeId: string,
    workDate: string,
    position: AttendanceGpsPosition,
  ) {
    if (realApi) {
      return logs.post<AttendanceLog, AttendanceGpsPosition & { method: 'WEB' }>(action, {
        ...position,
        method: 'WEB',
      })
    }

    if (action === 'check-in') {
      const dayLogs = await logs.list({ filters: { employeeId, workDate }, page: 1, limit: 100 })
      if (dayLogs.items.some(item => item.checkIn)) {
        throw new Error(t('attendance.alreadyCheckedIn'))
      }
      return logs.create({
        employeeId,
        locationId: null,
        workDate,
        checkIn: new Date().toISOString(),
        checkOut: null,
        checkInLat: position.latitude,
        checkInLng: position.longitude,
        checkOutLat: null,
        checkOutLng: null,
        gpsAccuracyM: position.accuracyM,
        deviceId: null,
        method: 'gps',
        reason: null,
        editedBy: null,
        status: 'present',
      })
    }

    const dayLogs = await logs.list({ filters: { employeeId, workDate }, page: 1, limit: 100 })
    const openLog = dayLogs.items.find(item => item.checkIn && !item.checkOut)
    if (!openLog) throw new Error(t('attendance.noOpenAttendance'))

    return logs.update(openLog.id, {
      checkOut: new Date().toISOString(),
      checkOutLat: position.latitude,
      checkOutLng: position.longitude,
      gpsAccuracyM: position.accuracyM,
    })
  }

  return {
    locations: useRestApi<AttendanceLocation>('attendance-locations'),
    logs,
    myLogs,
    corrections,
    myCorrections,
    overtime,
    summary: useRestApi<AttendanceDaySummary>('attendance-summary'),
    monthlySummary: useRestApi<AttendanceMonthSummary>('attendance-summary'),
    checkIn: (employeeId: string, workDate: string, position: AttendanceGpsPosition) =>
      recordGpsAction('check-in', employeeId, workDate, position),
    checkOut: (employeeId: string, workDate: string, position: AttendanceGpsPosition) =>
      recordGpsAction('check-out', employeeId, workDate, position),
    listMyLogs(options: Parameters<typeof myLogs.list>[0], employeeId: string) {
      return realApi
        ? myLogs.list(options)
        : logs.list({ ...options, filters: { ...options?.filters, employeeId } })
    },
    listMyCorrections(options: Parameters<typeof myCorrections.list>[0], employeeId: string) {
      return realApi
        ? myCorrections.list(options)
        : corrections.list({ ...options, filters: { ...options?.filters, employeeId } })
    },
    async createCorrection(request: AttendanceCorrectionRequest, employeeId: string) {
      if (realApi) return corrections.create<AttendanceCorrection, AttendanceCorrectionRequest>(request)

      const logsForDate = await logs.list({ filters: { employeeId, workDate: request.workDate }, page: 1, limit: 100 })
      const attendanceLog = logsForDate.items.find(item => item.workDate === request.workDate)
      if (!attendanceLog) {
        throw new Error('Mock corrections require an attendance log for the requested date.')
      }

      return corrections.create({
        ...request,
        employeeId,
        attendanceLogId: attendanceLog.id,
        status: 'pending',
        decidedBy: null,
        decidedAt: null,
      })
    },
    markAbsent(date: string) {
      if (!realApi) throw new Error('Mark absent requires the attendance API to be enabled.')
      return logs.post<unknown, { date: string }>('mark-absent', { date })
    },
    approveCorrection: (id: string) => corrections.action<AttendanceCorrection>(id, 'approve'),
    rejectCorrection: (id: string) => corrections.action<AttendanceCorrection>(id, 'reject'),
    approveOvertime: (id: string) => overtime.action<OvertimeRecord>(id, 'approve'),
    rejectOvertime: (id: string, reason: string) => overtime.action<OvertimeRecord>(id, 'reject', { reason }),
  }
}
