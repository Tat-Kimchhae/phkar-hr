import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsBoolean, IsNumber, IsOptional, IsString, Min } from "class-validator";

export class LeaveTypeDto {
  @ApiProperty()
  @IsString()
  name!: string;

  @ApiProperty({ minimum: 0 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  daysPerYear!: number;

  @ApiProperty()
  @IsBoolean()
  isPaid!: boolean;

  @ApiProperty()
  @IsBoolean()
  carryOver!: boolean;

  @ApiProperty()
  @IsBoolean()
  requiresAttachment!: boolean;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxDaysPerRequest?: number;
}
