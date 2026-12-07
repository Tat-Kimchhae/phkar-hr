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

export type AttendanceListItem = AttendanceLogRecord & {
  employee: {
    employeeNo: string;
    firstName: string;
    lastName: string;
    firstNameKh: string;
    lastNameKh: string;
    departmentId: bigint;
    branchId: bigint;
  };
};

export interface AttendanceListQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  employeeId?: bigint;
  branchId?: bigint;
  departmentId?: bigint;
  status?: AttendanceLogStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface MyAttendanceListFilter {
  status?: AttendanceLogStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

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
  abstract list(query: AttendanceListQuery): Promise<{
    logs: AttendanceListItem[];
    total: number;
  }>;
  abstract listMine(
    employeeId: bigint,
    filter: MyAttendanceListFilter,
  ): Promise<{ logs: AttendanceLogRecord[]; total: number }>;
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
