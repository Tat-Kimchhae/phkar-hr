import { IsArray, IsString, MinLength } from "class-validator";

export class ReplaceRolesDto {
  @IsArray()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  roleNames!: string[];
}
