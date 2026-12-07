import { ApiProperty } from "@nestjs/swagger";
import { IsDateString, Matches } from "class-validator";

export class MarkAbsentDto {
  @ApiProperty({ format: "date" })
  @IsDateString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;
}
