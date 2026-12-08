import { Controller, Get, Query, Req, Res, StreamableFile, UseGuards } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from "@nestjs/swagger";
import type { Response } from "express";
import { workDateFor } from "../attendance/attendance-rules.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { Roles } from "../users/decorators/roles.decorator.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import {
  AttendanceSummaryReportQueryDto,
  EmployeesReportQueryDto,
  LeaveSummaryReportQueryDto,
} from "./dto/report-query.dto.js";
import { buildWorkbook } from "./report-rules.js";
import { ReportResult, ReportsService } from "./reports.service.js";

const XLSX_CONTENT_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

@ApiTags("reports")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get("employees")
  @Roles("admin", "hr", "manager")
  @ApiOkResponse({ description: "Employee report rows" })
  @ApiProduces("application/json", XLSX_CONTENT_TYPE)
  async employees(
    @Req() req: { user: JwtUser },
    @Query() filter: EmployeesReportQueryDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.reports.employees(req.user, filter);
    const date = workDateFor(new Date()).toISOString().slice(0, 10);
    return this.respond(result, filter.format, `employees-${date}`, response);
  }

  @Get("leave-summary")
  @Roles("admin", "hr", "manager")
  @ApiOkResponse({ description: "Leave balance summary report rows" })
  @ApiProduces("application/json", XLSX_CONTENT_TYPE)
  async leaveSummary(
    @Req() req: { user: JwtUser },
    @Query() filter: LeaveSummaryReportQueryDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.reports.leaveSummary(req.user, filter);
    const year = filter.year ?? workDateFor(new Date()).getUTCFullYear();
    return this.respond(result, filter.format, `leave-summary-${year}`, response);
  }

  @Get("attendance-summary")
  @Roles("admin", "hr", "manager")
  @ApiOkResponse({ description: "Attendance summary report rows" })
  @ApiProduces("application/json", XLSX_CONTENT_TYPE)
  async attendanceSummary(
    @Req() req: { user: JwtUser },
    @Query() filter: AttendanceSummaryReportQueryDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.reports.attendanceSummary(req.user, filter);
    return this.respond(
      result,
      filter.format,
      `attendance-summary-${filter.from}-${filter.to}`,
      response,
    );
  }

  private async respond(
    result: ReportResult,
    format: "json" | "xlsx" | undefined,
    filename: string,
    response: Response,
  ) {
    if (format !== "xlsx") {
      return { columns: result.columns, rows: result.rows, total: result.rows.length };
    }
    response.setHeader("Content-Type", XLSX_CONTENT_TYPE);
    response.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
    return new StreamableFile(
      await buildWorkbook(result.name, result.columns, result.rows),
      { type: XLSX_CONTENT_TYPE },
    );
  }
}
