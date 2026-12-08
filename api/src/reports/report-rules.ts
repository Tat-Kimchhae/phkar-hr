import ExcelJS from "exceljs";
import type {
  AttendanceReportRecord,
  EmployeeReportRecord,
  LeaveBalanceReportRecord,
} from "./contracts/reports.contract.js";

export interface ReportColumn {
  key: string;
  label: string;
}

export interface EmployeeReportRow extends Record<string, unknown> {
  employeeNo: string;
  name: string;
  nameKh: string;
  branch: string;
  department: string;
  position: string;
  hireDate: string;
  status: string;
  phone: string | null;
  email: string | null;
}

export interface LeaveSummaryRow extends Record<string, unknown> {
  employeeNo: string;
  name: string;
  nameKh: string;
  department: string;
  leaveType: string;
  entitled: number;
  used: number;
  pending: number;
  remaining: number;
}

export interface AttendanceSummaryRow extends Record<string, unknown> {
  employeeNo: string;
  name: string;
  nameKh: string;
  department: string;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  corrected: number;
  totalDays: number;
}

export const REPORT_COLUMNS = {
  employees: [
    { key: "employeeNo", label: "Employee No" },
    { key: "name", label: "Name" },
    { key: "nameKh", label: "Name (Khmer)" },
    { key: "branch", label: "Branch" },
    { key: "department", label: "Department" },
    { key: "position", label: "Position" },
    { key: "hireDate", label: "Hire Date" },
    { key: "status", label: "Status" },
    { key: "phone", label: "Phone" },
    { key: "email", label: "Email" },
  ],
  leaveSummary: [
    { key: "employeeNo", label: "Employee No" },
    { key: "name", label: "Name" },
    { key: "nameKh", label: "Name (Khmer)" },
    { key: "department", label: "Department" },
    { key: "leaveType", label: "Leave Type" },
    { key: "entitled", label: "Entitled" },
    { key: "used", label: "Used" },
    { key: "pending", label: "Pending" },
    { key: "remaining", label: "Remaining" },
  ],
  attendanceSummary: [
    { key: "employeeNo", label: "Employee No" },
    { key: "name", label: "Name" },
    { key: "nameKh", label: "Name (Khmer)" },
    { key: "department", label: "Department" },
    { key: "present", label: "Present" },
    { key: "late", label: "Late" },
    { key: "absent", label: "Absent" },
    { key: "onLeave", label: "On Leave" },
    { key: "corrected", label: "Corrected" },
    { key: "totalDays", label: "Total Days" },
  ],
} satisfies Record<string, ReportColumn[]>;

export function buildEmployeeRows(records: EmployeeReportRecord[]): EmployeeReportRow[] {
  return records.map((record) => ({
    employeeNo: record.employeeNo,
    name: `${record.firstName} ${record.lastName}`,
    nameKh: `${record.lastNameKh} ${record.firstNameKh}`,
    branch: record.branch,
    department: record.department,
    position: record.position,
    hireDate: record.hireDate.toISOString().slice(0, 10),
    status: record.status,
    phone: record.phone,
    email: record.email,
  }));
}

export function buildLeaveSummaryRows(records: LeaveBalanceReportRecord[]): LeaveSummaryRow[] {
  return records.map((record) => ({
    employeeNo: record.employeeNo,
    name: `${record.firstName} ${record.lastName}`,
    nameKh: `${record.lastNameKh} ${record.firstNameKh}`,
    department: record.department,
    leaveType: record.leaveType,
    entitled: record.entitled,
    used: record.used,
    pending: record.pending,
    remaining: record.entitled - record.used,
  }));
}

export function buildAttendanceSummaryRows(
  records: AttendanceReportRecord[],
): AttendanceSummaryRow[] {
  return records.map((record) => ({
    employeeNo: record.employeeNo,
    name: `${record.firstName} ${record.lastName}`,
    nameKh: `${record.lastNameKh} ${record.firstNameKh}`,
    department: record.department,
    present: record.present,
    late: record.late,
    absent: record.absent,
    onLeave: record.onLeave,
    corrected: record.corrected,
    totalDays: record.present + record.late + record.absent + record.onLeave + record.corrected,
  }));
}

export function sanitizeCell(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return /^[\t\r\n ]*[=+\-@]/.test(value) ? `'${value}` : value;
}

export async function buildWorkbook(
  sheetName: string,
  columns: ReportColumn[],
  rows: Record<string, unknown>[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns.map((column) => ({ key: column.key, width: 18 }));
  sheet.addRow(columns.map((column) => sanitizeCell(column.label)));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  for (const row of rows) {
    sheet.addRow(columns.map((column) => sanitizeCell(row[column.key])));
  }
  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data);
}
