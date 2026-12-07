import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, Matches } from "class-validator";

export class DepartmentFilterDto {
  @ApiPropertyOptional({ pattern: "^\\d+$" })
  @IsOptional()
  @Matches(/^\d+$/)
  branchId?: string;
}
