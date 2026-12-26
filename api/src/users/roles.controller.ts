import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { Roles } from "./decorators/roles.decorator.js";
import { RolesGuard } from "./guards/roles.guard.js";
import { UsersService } from "./users.service.js";

@ApiTags("roles")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("roles")
export class RolesController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @Roles("admin")
  list() {
    return this.usersService.listRoles();
  }
}
