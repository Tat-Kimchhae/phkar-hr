import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional, IsString, Matches } from "class-validator";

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
  @IsString()
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  attachmentPath?: string;
}
