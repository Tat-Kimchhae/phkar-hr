import { Body, Controller, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { Roles } from "../users/decorators/roles.decorator.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { CheckInDto } from "./dto/check-in.dto.js";
import { AttendanceQueryDto, MyAttendanceQueryDto } from "./dto/attendance-query.dto.js";
import { MarkAbsentDto } from "./dto/mark-absent.dto.js";
import { AttendanceService } from "./attendance.service.js";

@ApiTags("attendance")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("attendance")
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get("me")
  @ApiOkResponse({ description: "The caller's attendance logs" })
  mine(@Req() req: { user: JwtUser }, @Query() filter: MyAttendanceQueryDto) {
    return this.attendance.mine(req.user, filter);
  }

  @Get()
  @ApiOkResponse({ description: "Attendance logs within the caller's data scope" })
  list(@Req() req: { user: JwtUser }, @Query() filter: AttendanceQueryDto) {
    return this.attendance.list(req.user, filter);
  }

  @Post("check-in")
  @ApiCreatedResponse({ description: "Attendance check-in recorded" })
  checkIn(@Req() req: { user: JwtUser }, @Body() dto: CheckInDto) {
    return this.attendance.checkIn(req.user, dto);
  }

  @Post("check-out")
  @ApiCreatedResponse({ description: "Attendance check-out recorded" })
  checkOut(@Req() req: { user: JwtUser }, @Body() dto: CheckInDto) {
    return this.attendance.checkOut(req.user, dto);
  }

  @Post("mark-absent")
  @Roles("admin", "hr")
  @ApiCreatedResponse({ description: "Attendance absence records created" })
  markAbsent(@Req() req: { user: JwtUser }, @Body() dto: MarkAbsentDto) {
    return this.attendance.markAbsent(req.user, new Date(`${dto.date}T00:00:00.000Z`));
  }
}
