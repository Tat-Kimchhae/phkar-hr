import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, Matches } from "class-validator";

export class PositionFilterDto {
  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @Matches(/^\d+$/)
  departmentId?: string;
}
