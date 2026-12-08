import { BadRequestException, ForbiddenException, Injectable } from "@nestjs/common";
import { workDateFor } from "../attendance/attendance-rules.js";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { ReportsContract } from "./contracts/reports.contract.js";
import {
  AttendanceSummaryReportQueryDto,
  EmployeesReportQueryDto,
  LeaveSummaryReportQueryDto,
} from "./dto/report-query.dto.js";
import {
  buildAttendanceSummaryRows,
  buildEmployeeRows,
  buildLeaveSummaryRows,
  REPORT_COLUMNS,
  type ReportColumn,
} from "./report-rules.js";

export const MAX_REPORT_ROWS = 5000;

export interface ReportResult {
  name: string;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
}

@Injectable()
export class ReportsService {
  constructor(
    private readonly reports: ReportsContract,
    private readonly users: UsersContract,
    private readonly dataScope: DataScopeService,
  ) {}

  async employees(actor: JwtUser, filter: EmployeesReportQueryDto): Promise<ReportResult> {
    const { context, scope } = await this.requestContext(actor);
    const records = await this.reports.findEmployees({
      companyId: context.companyId,
      ...(scope.kind === "all" ? {} : { employeeIds: scope.employeeIds }),
      ...(filter.branchId ? { branchId: BigInt(filter.branchId) } : {}),
      ...(filter.departmentId ? { departmentId: BigInt(filter.departmentId) } : {}),
      ...(filter.status ? { status: filter.status } : {}),
    });
    this.checkRowLimit(records.length);
    return {
      name: "employees",
      columns: REPORT_COLUMNS.employees,
      rows: buildEmployeeRows(records),
    };
  }

  async leaveSummary(actor: JwtUser, filter: LeaveSummaryReportQueryDto): Promise<ReportResult> {
    const { context, scope } = await this.requestContext(actor);
    const employeeId = filter.employeeId ? BigInt(filter.employeeId) : undefined;
    const year = filter.year ?? workDateFor(new Date()).getUTCFullYear();
    const employeeIds = this.scopedEmployeeIds(scope, employeeId);
    const records = await this.reports.findLeaveBalances({
      companyId: context.companyId,
      ...(employeeIds === undefined ? {} : { employeeIds }),
      ...(filter.branchId ? { branchId: BigInt(filter.branchId) } : {}),
      ...(filter.departmentId ? { departmentId: BigInt(filter.departmentId) } : {}),
      ...(filter.leaveTypeId ? { leaveTypeId: BigInt(filter.leaveTypeId) } : {}),
      year,
    });
    this.checkRowLimit(records.length);
    return {
      name: "leave-summary",
      columns: REPORT_COLUMNS.leaveSummary,
      rows: buildLeaveSummaryRows(records),
    };
  }

  async attendanceSummary(
    actor: JwtUser,
    filter: AttendanceSummaryReportQueryDto,
  ): Promise<ReportResult> {
    const from = workDateFor(new Date(`${filter.from}T00:00:00.000Z`));
    const to = workDateFor(new Date(`${filter.to}T00:00:00.000Z`));
    if (from > to) throw new BadRequestException("from must be on or before to");
    const rangeDays = Math.floor((to.getTime() - from.getTime()) / 86_400_000) + 1;
    if (rangeDays > 366) throw new BadRequestException("Date range cannot exceed 366 days");

    const { context, scope } = await this.requestContext(actor);
    const employeeId = filter.employeeId ? BigInt(filter.employeeId) : undefined;
    const employeeIds = scope.kind === "all"
      ? undefined
      : employeeId === undefined
        ? scope.employeeIds
        : scope.employeeIds.filter((id) => id === employeeId);
    const records = await this.reports.countAttendanceByStatus({
      companyId: context.companyId,
      ...(employeeIds === undefined ? {} : { employeeIds }),
      ...(scope.kind === "all" && employeeId !== undefined ? { employeeId } : {}),
      ...(filter.branchId ? { branchId: BigInt(filter.branchId) } : {}),
      ...(filter.departmentId ? { departmentId: BigInt(filter.departmentId) } : {}),
      from,
      to,
    });
    this.checkRowLimit(records.length);
    return {
      name: "attendance-summary",
      columns: REPORT_COLUMNS.attendanceSummary,
      rows: buildAttendanceSummaryRows(records),
    };
  }

  private async requestContext(actor: JwtUser) {
    const [context, scope] = await Promise.all([
      this.users.findScopeContextByUserId(BigInt(actor.id)),
      this.dataScope.resolve(actor),
    ]);
    if (!context) throw new ForbiddenException();
    return { context, scope };
  }

  private scopedEmployeeIds(
    scope: Awaited<ReturnType<DataScopeService["resolve"]>>,
    employeeId?: bigint,
  ): bigint[] | undefined {
    if (scope.kind === "all") {
      return employeeId === undefined ? undefined : [employeeId];
    }
    return employeeId === undefined
      ? scope.employeeIds
      : scope.employeeIds.filter((id) => id === employeeId);
  }

  private checkRowLimit(rowCount: number): void {
    if (rowCount > MAX_REPORT_ROWS) {
      throw new BadRequestException("Too many rows, narrow the filters");
    }
  }
}
