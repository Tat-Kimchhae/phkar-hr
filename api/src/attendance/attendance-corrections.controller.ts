import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { Roles } from "../users/decorators/roles.decorator.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { ParseBigIntPipe } from "../users/pipes/parse-bigint.pipe.js";
import {
  AttendanceCorrectionQueryDto,
  CreateAttendanceCorrectionDto,
  MyAttendanceCorrectionQueryDto,
} from "./dto/attendance-correction.dto.js";
import { AttendanceCorrectionsService } from "./attendance-corrections.service.js";

@ApiTags("attendance corrections")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("attendance/corrections")
export class AttendanceCorrectionsController {
  constructor(private readonly corrections: AttendanceCorrectionsService) {}

  @Post()
  @ApiCreatedResponse({ description: "Attendance correction requested" })
  create(@Req() req: { user: JwtUser }, @Body() dto: CreateAttendanceCorrectionDto) {
    return this.corrections.create(req.user, dto);
  }

  @Get("me")
  @ApiOkResponse({ description: "The caller's attendance corrections" })
  mine(
    @Req() req: { user: JwtUser },
    @Query() filter: MyAttendanceCorrectionQueryDto,
  ) {
    return this.corrections.mine(req.user, filter);
  }

  @Get()
  @ApiOkResponse({ description: "Attendance corrections within the caller's data scope" })
  list(
    @Req() req: { user: JwtUser },
    @Query() filter: AttendanceCorrectionQueryDto,
  ) {
    return this.corrections.list(req.user, filter);
  }

  @Patch(":id/approve")
  @Roles("admin", "hr", "manager")
  @ApiOkResponse({ description: "Attendance correction approved" })
  approve(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.corrections.approve(req.user, id);
  }

  @Patch(":id/reject")
  @Roles("admin", "hr", "manager")
  @ApiOkResponse({ description: "Attendance correction rejected" })
  reject(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.corrections.reject(req.user, id);
  }
}
