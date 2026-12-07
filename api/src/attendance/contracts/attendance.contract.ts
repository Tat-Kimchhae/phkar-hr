import type {
  AttendanceLog,
  AttendanceLogStatus,
  AttendanceMethod,
} from "../../../generated/prisma/client.js";

export type AttendanceLogRecord = Pick<
  AttendanceLog,
  | "id"
  | "employeeId"
  | "locationId"
  | "workDate"
  | "checkIn"
  | "checkOut"
  | "status"
  | "method"
  | "gpsAccuracyM"
>;

export interface CheckInData {
  employeeId: bigint;
  locationId: bigint;
  workDate: Date;
  checkIn: Date;
  lat: number;
  lng: number;
  accuracyM: number;
  isMockLocation: false;
  deviceId?: string;
  method: AttendanceMethod;
  status: AttendanceLogStatus;
}

export interface CheckOutData {
  checkOut: Date;
  lat: number;
  lng: number;
}

export interface SystemAttendanceLogData {
  employeeId: bigint;
  workDate: Date;
  status: "ABSENT" | "ON_LEAVE";
}

export abstract class AttendanceContract {
  abstract findBranchLocations(employeeId: bigint): Promise<{
    id: bigint;
    name: string;
    latitude: number;
    longitude: number;
    radiusM: number;
  }[]>;
  abstract findLog(
    employeeId: bigint,
    workDate: Date,
  ): Promise<AttendanceLogRecord | null>;
  abstract createCheckIn(data: CheckInData): Promise<AttendanceLogRecord | null>;
  abstract setCheckOut(logId: bigint, data: CheckOutData): Promise<AttendanceLogRecord>;
  abstract findAttendanceSettings(employeeId: bigint): Promise<{
    startMinutes: number;
    graceMinutes: number;
  } | null>;
  abstract findDayContext(companyId: bigint, workDate: Date): Promise<{
    workWeek: string[];
    holidayDates: Date[];
  } | null>;
  abstract findEmployeesWithoutLog(companyId: bigint, workDate: Date): Promise<{
    employeeId: bigint;
    onLeave: boolean;
  }[]>;
  abstract createSystemLogs(rows: SystemAttendanceLogData[]): Promise<number>;
}
