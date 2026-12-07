import type { AttendanceLogRecord } from "./contracts/attendance.contract.js";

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
