import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";

export class LeaveBalanceQueryDto {
  @ApiPropertyOptional({ description: "Calendar year; defaults to the current year" })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(9999)
  year = new Date().getFullYear();
}
