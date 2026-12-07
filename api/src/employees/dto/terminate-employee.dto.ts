import { ApiProperty } from "@nestjs/swagger";
import { IsDateString, IsString, MinLength } from "class-validator";

export class TerminateEmployeeDto {
  @ApiProperty({ format: "date" })
  @IsDateString()
  terminationDate!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  terminationReason!: string;
}
