import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { CheckInDto } from "./dto/check-in.dto.js";
import { serializeAttendanceLog } from "./attendance-mappers.js";
import {
  findContainingLocation,
  isWorkingDay,
  MAX_ACCURACY_M,
  resolveCheckInStatus,
  workDateFor,
} from "./attendance-rules.js";

@Injectable()
export class AttendanceService {
  constructor(
    private readonly attendance: AttendanceContract,
    private readonly users: UsersContract,
  ) {}

  async checkIn(actor: JwtUser, dto: CheckInDto) {
    const context = await this.context(actor);
    const location = await this.validateLocation(context.employeeId, dto);
    const now = new Date();
    const workDate = workDateFor(now);
    const settings = await this.attendance.findAttendanceSettings(context.employeeId);
    const created = await this.attendance.createCheckIn({
      employeeId: context.employeeId,
      locationId: location.id,
      workDate,
      checkIn: now,
      lat: dto.latitude,
      lng: dto.longitude,
      accuracyM: dto.accuracyM,
      isMockLocation: false,
      ...(dto.deviceId === undefined ? {} : { deviceId: dto.deviceId }),
      method: dto.method ?? "WEB",
      status: settings
        ? resolveCheckInStatus(now, settings.startMinutes, settings.graceMinutes)
        : "PRESENT",
    });
    if (!created) throw new ConflictException("Already checked in today");
    return serializeAttendanceLog(created);
  }

  async markAbsent(actor: JwtUser, workDate: Date) {
    const context = await this.context(actor);
    const day = await this.attendance.findDayContext(context.companyId, workDate);
    const formattedWorkDate = workDate.toISOString().slice(0, 10);
    if (!day || !isWorkingDay(workDate, day.workWeek, day.holidayDates)) {
      return { workDate: formattedWorkDate, created: 0, skipped: "Not a working day" };
    }
    if (workDate >= workDateFor(new Date())) {
      throw new BadRequestException("Only past dates can be marked");
    }

    const employees = await this.attendance.findEmployeesWithoutLog(context.companyId, workDate);
    const rows = employees.map((employee) => ({
      employeeId: employee.employeeId,
      workDate,
      status: employee.onLeave ? "ON_LEAVE" as const : "ABSENT" as const,
    }));
    const created = await this.attendance.createSystemLogs(rows);
    return {
      workDate: formattedWorkDate,
      created,
      absent: rows.filter((row) => row.status === "ABSENT").length,
      onLeave: rows.filter((row) => row.status === "ON_LEAVE").length,
    };
  }

  async checkOut(actor: JwtUser, dto: CheckInDto) {
    const context = await this.context(actor);
    await this.validateLocation(context.employeeId, dto);
    const workDate = workDateFor(new Date());
    const log = await this.attendance.findLog(context.employeeId, workDate);
    if (!log?.checkIn) throw new ConflictException("You have not checked in today");
    if (log.checkOut) throw new ConflictException("Already checked out today");

    const updated = await this.attendance.setCheckOut(log.id, {
      checkOut: new Date(),
      lat: dto.latitude,
      lng: dto.longitude,
    });
    return serializeAttendanceLog(updated);
  }

  private async context(actor: JwtUser) {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    return context;
  }

  private async validateLocation(
    employeeId: bigint,
    dto: CheckInDto,
  ) {
    if (dto.isMockLocation === true) {
      throw new BadRequestException("Mock location is not allowed");
    }
    if (dto.accuracyM > MAX_ACCURACY_M) {
      throw new BadRequestException("GPS accuracy is too low, move to an open area and try again");
    }
    const locations = await this.attendance.findBranchLocations(employeeId);
    if (locations.length === 0) {
      throw new ConflictException("No attendance location is configured for your branch");
    }
    const location = findContainingLocation(dto.latitude, dto.longitude, locations);
    if (!location) {
      throw new ForbiddenException("You are outside the allowed attendance area");
    }
    return location;
  }
}
