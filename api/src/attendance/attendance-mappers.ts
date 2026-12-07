import type {
  AttendanceListItem,
  AttendanceLogRecord,
} from "./contracts/attendance.contract.js";
import type { AttendanceCorrectionRecord } from "./contracts/attendance-corrections.contract.js";

export function serializeAttendanceLog(log: AttendanceLogRecord) {
  return {
    id: log.id.toString(),
    employeeId: log.employeeId.toString(),
    locationId: log.locationId?.toString() ?? null,
    workDate: log.workDate.toISOString().slice(0, 10),
    checkIn: log.checkIn?.toISOString() ?? null,
    checkOut: log.checkOut?.toISOString() ?? null,
    status: log.status,
    method: log.method,
    gpsAccuracyM: log.gpsAccuracyM === null ? null : Number(log.gpsAccuracyM),
  };
}

export function serializeAttendanceListItem(log: AttendanceListItem) {
  return {
    ...serializeAttendanceLog(log),
    employee: {
      employeeNo: log.employee.employeeNo,
      name: `${log.employee.firstName} ${log.employee.lastName}`,
      nameKh: `${log.employee.lastNameKh} ${log.employee.firstNameKh}`,
    },
  };
}

export function serializeAttendanceCorrection(correction: AttendanceCorrectionRecord) {
  return {
    id: correction.id.toString(),
    employeeId: correction.employeeId.toString(),
    attendanceLogId: correction.attendanceLogId?.toString() ?? null,
    workDate: correction.workDate.toISOString().slice(0, 10),
    requestedCheckIn: correction.requestedCheckIn?.toISOString() ?? null,
    requestedCheckOut: correction.requestedCheckOut?.toISOString() ?? null,
    reason: correction.reason,
    status: correction.status,
    decidedBy: correction.decidedBy?.toString() ?? null,
    decidedAt: correction.decidedAt?.toISOString() ?? null,
    createdAt: correction.createdAt.toISOString(),
  };
}
