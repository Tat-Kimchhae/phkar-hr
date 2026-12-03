import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsEmail, IsEnum, IsOptional, IsString, Matches, MinLength } from "class-validator";
import { Gender } from "../../../generated/prisma/client.js";

export class EmployeeDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  employeeNo!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  firstName!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  lastName!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  firstNameKh!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  lastNameKh!: string;

  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ format: "date" })
  @IsOptional()
  @IsDateString()
  dob?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ format: "email" })
  @IsEmail()
  email!: string;

  @ApiProperty({ format: "date" })
  @IsDateString()
  hireDate!: string;

  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  branchId!: string;

  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  departmentId!: string;

  @ApiProperty({ pattern: "^\\d+$" })
  @IsString()
  @Matches(/^\d+$/)
  positionId!: string;

  @ApiPropertyOptional({ nullable: true, pattern: "^\\d+$" })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  managerId?: string | null;
}
