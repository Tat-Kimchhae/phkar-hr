import { Body, Controller, Get, Param, Post, Put, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { Roles } from "../../users/decorators/roles.decorator.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { ParseBigIntPipe } from "../../users/pipes/parse-bigint.pipe.js";
import { LeaveTypeDto } from "./dto/leave-type.dto.js";
import { LeaveTypesService } from "./leave-types.service.js";

@ApiTags("leave types")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("leave/types")
export class LeaveTypesController {
  constructor(private readonly leaveTypes: LeaveTypesService) {}

  @Get()
  @ApiOkResponse({ description: "Leave types for the caller's company" })
  list(@Req() req: { user: JwtUser }) {
    return this.leaveTypes.list(req.user);
  }

  @Post()
  @Roles("admin", "hr")
  @ApiCreatedResponse({ description: "Leave type created" })
  create(@Req() req: { user: JwtUser }, @Body() dto: LeaveTypeDto) {
    return this.leaveTypes.create(req.user, dto);
  }

  @Put(":id")
  @Roles("admin", "hr")
  update(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: LeaveTypeDto,
  ) {
    return this.leaveTypes.update(req.user, id, dto);
  }
}
