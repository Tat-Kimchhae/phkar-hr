import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { ParseBigIntPipe } from "../../users/pipes/parse-bigint.pipe.js";
import { CreateLeaveRequestDto } from "./dto/create-leave-request.dto.js";
import { LeaveRequestQueryDto, MyLeaveRequestQueryDto } from "./dto/leave-request-query.dto.js";
import { LeaveRequestsService } from "./leave-requests.service.js";

@ApiTags("leave requests")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("leave/requests")
export class LeaveRequestsController {
  constructor(private readonly requests: LeaveRequestsService) {}

  @Post()
  @ApiCreatedResponse({ description: "Leave request submitted for approval" })
  create(@Req() req: { user: JwtUser }, @Body() dto: CreateLeaveRequestDto) {
    return this.requests.create(req.user, dto);
  }

  @Get("me")
  @ApiOkResponse({ description: "The caller's leave requests" })
  mine(@Req() req: { user: JwtUser }, @Query() filter: MyLeaveRequestQueryDto) {
    return this.requests.mine(req.user, filter);
  }

  @Get()
  @ApiOkResponse({ description: "Leave requests within the caller's data scope" })
  list(@Req() req: { user: JwtUser }, @Query() filter: LeaveRequestQueryDto) {
    return this.requests.list(req.user, filter);
  }

  @Get(":id")
  get(@Req() req: { user: JwtUser }, @Param("id", ParseBigIntPipe) id: bigint) {
    return this.requests.get(req.user, id);
  }
}
