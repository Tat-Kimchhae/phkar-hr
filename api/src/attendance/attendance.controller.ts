import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiCreatedResponse, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { CheckInDto } from "./dto/check-in.dto.js";
import { AttendanceService } from "./attendance.service.js";

@ApiTags("attendance")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("attendance")
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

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
}
