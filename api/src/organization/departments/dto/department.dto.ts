import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MinLength } from "class-validator";

export class DepartmentDto {
  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  branchId!: string;

  @ApiPropertyOptional({ nullable: true, pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  parentId?: string | null;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;
}
