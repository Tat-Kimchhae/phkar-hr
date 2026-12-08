import type {
  AttendanceLogStatus,
  EmployeeStatus,
} from "../../../generated/prisma/client.js";

export interface EmployeeReportQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  branchId?: bigint;
  departmentId?: bigint;
  status?: EmployeeStatus;
}

export interface EmployeeReportRecord {
  employeeNo: string;
  firstName: string;
  lastName: string;
  firstNameKh: string;
  lastNameKh: string;
  branch: string;
  department: string;
  position: string;
  hireDate: Date;
  status: EmployeeStatus;
  phone: string | null;
  email: string | null;
}

export interface LeaveBalanceReportQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  branchId?: bigint;
  departmentId?: bigint;
  leaveTypeId?: bigint;
  year: number;
}

export interface LeaveBalanceReportRecord {
  employeeNo: string;
  firstName: string;
  lastName: string;
  firstNameKh: string;
  lastNameKh: string;
  department: string;
  leaveType: string;
  entitled: number;
  used: number;
  pending: number;
}

export interface AttendanceReportQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  employeeId?: bigint;
  branchId?: bigint;
  departmentId?: bigint;
  from: Date;
  to: Date;
}

export interface AttendanceReportRecord {
  employeeNo: string;
  firstName: string;
  lastName: string;
  firstNameKh: string;
  lastNameKh: string;
  department: string;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  corrected: number;
}

export abstract class ReportsContract {
  abstract findEmployees(query: EmployeeReportQuery): Promise<EmployeeReportRecord[]>;
  abstract findLeaveBalances(query: LeaveBalanceReportQuery): Promise<LeaveBalanceReportRecord[]>;
  abstract countAttendanceByStatus(query: AttendanceReportQuery): Promise<AttendanceReportRecord[]>;
}
