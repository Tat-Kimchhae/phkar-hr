import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsDateString, IsOptional, IsString, Matches } from "class-validator";

export class CreateLeaveRequestDto {
  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  leaveTypeId!: string;

  @ApiProperty({ format: "date" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate!: string;

  @ApiProperty({ format: "date" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  startHalf?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  endHalf?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  attachmentPath?: string;
}
