import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length, MinLength } from "class-validator";

export class UpdateCompanyDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  taxId!: string;

  @ApiProperty({ minLength: 3, maxLength: 3 })
  @IsString()
  @Length(3, 3)
  defaultCurrency!: string;
}
