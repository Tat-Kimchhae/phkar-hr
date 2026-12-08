import { describe, expect, it } from "@jest/globals";
import ExcelJS from "exceljs";
import {
  buildAttendanceSummaryRows,
  buildEmployeeRows,
  buildLeaveSummaryRows,
  buildWorkbook,
  REPORT_COLUMNS,
  sanitizeCell,
} from "./report-rules.js";

describe("report rules", () => {
  it("maps employee and leave balance report rows", () => {
    const employee = {
      employeeNo: "EMP-1",
      firstName: "Dara",
      lastName: "Sok",
      firstNameKh: "ដារ៉ា",
      lastNameKh: "សុខ",
      branch: "Phnom Penh",
      department: "People",
      position: "Officer",
      hireDate: new Date("2020-03-04T00:00:00.000Z"),
      status: "ACTIVE" as const,
      phone: "012345678",
      email: "dara@example.com",
    };
    expect(buildEmployeeRows([employee])[0]).toEqual({
      employeeNo: "EMP-1",
      name: "Dara Sok",
      nameKh: "សុខ ដារ៉ា",
      branch: "Phnom Penh",
      department: "People",
      position: "Officer",
      hireDate: "2020-03-04",
      status: "ACTIVE",
      phone: "012345678",
      email: "dara@example.com",
    });

    expect(buildLeaveSummaryRows([{
      employeeNo: "EMP-1",
      firstName: "Dara",
      lastName: "Sok",
      firstNameKh: "ដារ៉ា",
      lastNameKh: "សុខ",
      department: "People",
      leaveType: "Annual",
      entitled: 18,
      used: 5.5,
      pending: 2,
    }])[0]).toEqual({
      employeeNo: "EMP-1",
      name: "Dara Sok",
      nameKh: "សុខ ដារ៉ា",
      department: "People",
      leaveType: "Annual",
      entitled: 18,
      used: 5.5,
      pending: 2,
      remaining: 12.5,
    });
  });

  it("maps attendance counts and totals all five statuses", () => {
    expect(buildAttendanceSummaryRows([{
      employeeNo: "EMP-1",
      firstName: "Dara",
      lastName: "Sok",
      firstNameKh: "ដារ៉ា",
      lastNameKh: "សុខ",
      department: "People",
      present: 2,
      late: 1,
      absent: 3,
      onLeave: 4,
      corrected: 5,
    }])[0]).toEqual({
      employeeNo: "EMP-1",
      name: "Dara Sok",
      nameKh: "សុខ ដារ៉ា",
      department: "People",
      present: 2,
      late: 1,
      absent: 3,
      onLeave: 4,
      corrected: 5,
      totalDays: 15,
    });
  });

  it("sanitizes formula-like strings without changing ordinary values or numbers", () => {
    expect(sanitizeCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(sanitizeCell(" -5 days")).toBe("' -5 days");
    expect(sanitizeCell("ordinary text")).toBe("ordinary text");
    expect(sanitizeCell(42)).toBe(42);
  });

  it("builds a workbook with labeled headers and sanitized string cells", async () => {
    const buffer = await buildWorkbook("Employees", REPORT_COLUMNS.employees, [{
      employeeNo: "EMP-1",
      name: "=cmd",
      nameKh: "សុខ ដារ៉ា",
      branch: "Phnom Penh",
      department: "People",
      position: "Officer",
      hireDate: "2020-03-04",
      status: "ACTIVE",
      phone: null,
      email: "dara@example.com",
    }]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.getWorksheet("Employees");
    expect(sheet).toBeDefined();
    expect(sheet?.rowCount).toBe(2);
    expect(sheet?.getRow(1).getCell(1).value).toBe("Employee No");
    expect(sheet?.getRow(2).getCell(2).value).toBe("'=cmd");
    expect(sheet?.getRow(1).getCell(1).font.bold).toBe(true);
    expect(sheet?.views[0]).toMatchObject({ state: "frozen", ySplit: 1 });
  });
});
