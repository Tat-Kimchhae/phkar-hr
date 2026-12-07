import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from "class-validator";
import { AttendanceLogStatus } from "../../../generated/prisma/client.js";

export class AttendanceQueryDto {
  @ApiPropertyOptional({ enum: AttendanceLogStatus })
  @IsOptional()
  @IsEnum(AttendanceLogStatus)
  status?: AttendanceLogStatus;

  @ApiPropertyOptional({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @ApiPropertyOptional({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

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

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}

export class MyAttendanceQueryDto {
  @ApiPropertyOptional({ enum: AttendanceLogStatus })
  @IsOptional()
  @IsEnum(AttendanceLogStatus)
  status?: AttendanceLogStatus;

  @ApiPropertyOptional({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @ApiPropertyOptional({ pattern: "^\\d{4}-\\d{2}-\\d{2}$", format: "date" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  to?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
