import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches, MinLength } from "class-validator";

export class PositionDto {
  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  departmentId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  title!: string;
}
