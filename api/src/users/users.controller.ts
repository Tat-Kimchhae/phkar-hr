import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { Roles } from "./decorators/roles.decorator.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { RolesGuard } from "./guards/roles.guard.js";
import { ReplaceRolesDto } from "./dto/replace-roles.dto.js";
import { ParseBigIntPipe } from "./pipes/parse-bigint.pipe.js";
import { UsersService } from "./users.service.js";

@ApiTags("users")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post(":id/reset-password")
  @HttpCode(204)
  @Roles("admin", "hr")
  async resetPassword(
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: ResetPasswordDto,
  ): Promise<void> {
    await this.usersService.resetPassword(id, dto.temporaryPassword);
  }

  @Put(":id/roles")
  @HttpCode(204)
  @Roles("admin")
  async replaceRoles(
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: ReplaceRolesDto,
  ): Promise<void> {
    await this.usersService.replaceRoles(id, dto.roleNames);
  }
}
