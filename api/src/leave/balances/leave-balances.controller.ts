import { Controller, Get, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { LeaveBalanceQueryDto } from "./dto/leave-balance-query.dto.js";
import { LeaveBalancesService } from "./leave-balances.service.js";

@ApiTags("leave balances")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("leave/balances")
export class LeaveBalancesController {
  constructor(private readonly balances: LeaveBalancesService) {}

  @Get("me")
  @ApiOkResponse({ description: "The caller's leave balances" })
  mine(@Req() req: { user: JwtUser }, @Query() query: LeaveBalanceQueryDto) {
    return this.balances.mine(req.user, query.year);
  }
}
