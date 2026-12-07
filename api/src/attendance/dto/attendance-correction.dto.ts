import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { AttendanceCorrectionStatus } from "../../../generated/prisma/client.js";

export class CreateAttendanceCorrectionDto {
  @ApiProperty({ format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  workDate!: string;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsDateString()
  requestedCheckIn?: string;

  @ApiPropertyOptional({ format: "date-time" })
  @IsOptional()
  @IsDateString()
  requestedCheckOut?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class AttendanceCorrectionQueryDto {
  @ApiPropertyOptional({ enum: AttendanceCorrectionStatus })
  @IsOptional()
  @IsEnum(AttendanceCorrectionStatus)
  status?: AttendanceCorrectionStatus;

  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  employeeId?: string;

  @ApiPropertyOptional({ format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @ApiPropertyOptional({ format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" })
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

export class MyAttendanceCorrectionQueryDto {
  @ApiPropertyOptional({ enum: AttendanceCorrectionStatus })
  @IsOptional()
  @IsEnum(AttendanceCorrectionStatus)
  status?: AttendanceCorrectionStatus;

  @ApiPropertyOptional({ format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" })
  @IsOptional()
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  from?: string;

  @ApiPropertyOptional({ format: "date", pattern: "^\\d{4}-\\d{2}-\\d{2}$" })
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
