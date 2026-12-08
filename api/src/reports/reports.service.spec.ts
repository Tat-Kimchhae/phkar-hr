import { BadRequestException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { ReportsContract } from "./contracts/reports.contract.js";
import {
  AttendanceSummaryReportQueryDto,
  EmployeesReportQueryDto,
  LeaveSummaryReportQueryDto,
} from "./dto/report-query.dto.js";
import { MAX_REPORT_ROWS, ReportsService } from "./reports.service.js";

describe("ReportsService", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const fn = () => jest.fn<(...args: any[]) => any>();
  const reports = {
    findEmployees: fn(),
    findLeaveBalances: fn(),
    countAttendanceByStatus: fn(),
  };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const admin = { id: "9", roles: ["admin"] };
  const employeeRecord = {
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
    phone: null,
    email: null,
  };
  let service: ReportsService;

  beforeEach(() => {
    jest.resetAllMocks();
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
    reports.findEmployees.mockResolvedValue([]);
    reports.findLeaveBalances.mockResolvedValue([]);
    reports.countAttendanceByStatus.mockResolvedValue([]);
    service = new ReportsService(
      reports as unknown as ReportsContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
  });

  it("does not add an employee ID filter for an admin", async () => {
    await service.employees(admin, new EmployeesReportQueryDto());
    expect(reports.findEmployees).toHaveBeenCalledWith({ companyId: 1n });
  });

  it("restricts manager reports to their team", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [7n, 8n] });
    await service.employees({ ...admin, roles: ["manager"] }, new EmployeesReportQueryDto());
    expect(reports.findEmployees).toHaveBeenCalledWith({
      companyId: 1n,
      employeeIds: [7n, 8n],
    });
  });

  it("returns no rows when an employee filter is outside manager scope", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [7n, 8n] });
    const result = await service.leaveSummary(
      { ...admin, roles: ["manager"] },
      Object.assign(new LeaveSummaryReportQueryDto(), { employeeId: "9", year: 2026 }),
    );
    expect(reports.findLeaveBalances).toHaveBeenCalledWith({
      companyId: 1n,
      employeeIds: [],
      year: 2026,
    });
    expect(result.rows).toHaveLength(0);

    await service.attendanceSummary(
      { ...admin, roles: ["manager"] },
      Object.assign(new AttendanceSummaryReportQueryDto(), {
        from: "2026-01-01",
        to: "2026-01-31",
        employeeId: "9",
      }),
    );
    expect(reports.countAttendanceByStatus).toHaveBeenCalledWith(expect.objectContaining({
      companyId: 1n,
      employeeIds: [],
    }));
  });

  it("rejects inverted and overlong attendance date ranges", async () => {
    await expect(service.attendanceSummary(admin, Object.assign(
      new AttendanceSummaryReportQueryDto(),
      { from: "2026-12-08", to: "2026-12-07" },
    ))).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.attendanceSummary(admin, Object.assign(
      new AttendanceSummaryReportQueryDto(),
      { from: "2025-01-01", to: "2026-01-02" },
    ))).rejects.toBeInstanceOf(BadRequestException);
    expect(reports.countAttendanceByStatus).not.toHaveBeenCalled();
  });

  it("rejects more than the maximum report row count", async () => {
    reports.findEmployees.mockResolvedValue(
      Array.from({ length: MAX_REPORT_ROWS + 1 }, () => employeeRecord),
    );
    await expect(service.employees(admin, new EmployeesReportQueryDto()))
      .rejects.toThrow("Too many rows, narrow the filters");
  });

  it("defaults the leave report year using the Phnom Penh date", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-31T17:30:00.000Z"));
    await service.leaveSummary(admin, new LeaveSummaryReportQueryDto());
    expect(reports.findLeaveBalances).toHaveBeenCalledWith({
      companyId: 1n,
      year: 2027,
    });
  });
});
