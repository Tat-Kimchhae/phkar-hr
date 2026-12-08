import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min } from "class-validator";
import { EmployeeStatus } from "../../../generated/prisma/client.js";

export class ReportFormatDto {
  @ApiPropertyOptional({ enum: ["json", "xlsx"], default: "json" })
  @IsOptional()
  @IsIn(["json", "xlsx"])
  format?: "json" | "xlsx";
}

export class EmployeesReportQueryDto extends ReportFormatDto {
  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  branchId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  departmentId?: string;

  @ApiPropertyOptional({ enum: EmployeeStatus })
  @IsOptional()
  @IsEnum(EmployeeStatus)
  status?: EmployeeStatus;
}

export class LeaveSummaryReportQueryDto extends ReportFormatDto {
  @ApiPropertyOptional({ minimum: 2000, maximum: 2100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  employeeId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  branchId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  departmentId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  leaveTypeId?: string;
}

export class AttendanceSummaryReportQueryDto extends ReportFormatDto {
  @ApiProperty({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from!: string;

  @ApiProperty({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to!: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  employeeId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  branchId?: string;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  departmentId?: string;
}
