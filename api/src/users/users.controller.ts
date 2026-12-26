import { Body, Controller, Get, HttpCode, Param, Post, Put, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { Roles } from "./decorators/roles.decorator.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { RolesGuard } from "./guards/roles.guard.js";
import { ReplaceRolesDto } from "./dto/replace-roles.dto.js";
import { UserFilterDto } from "./dto/user-filter.dto.js";
import { ParseBigIntPipe } from "./pipes/parse-bigint.pipe.js";
import { UsersService } from "./users.service.js";
import { JwtUser } from "../common/types/jwt.types.js";

@ApiTags("users")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("users")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles("admin")
  list(@Query() filter: UserFilterDto) {
    return this.usersService.list(filter);
  }

  @Post(":id/reset-password")
  @HttpCode(204)
  @Roles("admin", "hr")
  async resetPassword(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: ResetPasswordDto,
  ): Promise<void> {
    await this.usersService.resetPassword(req.user, id, dto.temporaryPassword);
  }

  @Put(":id/roles")
  @HttpCode(204)
  @Roles("admin")
  async replaceRoles(@Param("id", ParseBigIntPipe) id: bigint, @Body() dto: ReplaceRolesDto): Promise<void> {
    await this.usersService.replaceRoles(id, dto.roleNames);
  }
}
