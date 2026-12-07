import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { AttendanceQueryDto, MyAttendanceQueryDto } from "./dto/attendance-query.dto.js";
import { CheckInDto } from "./dto/check-in.dto.js";
import { serializeAttendanceListItem, serializeAttendanceLog } from "./attendance-mappers.js";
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
    private readonly dataScope: DataScopeService,
  ) {}

  async list(actor: JwtUser, filter: AttendanceQueryDto) {
    const [context, scope] = await Promise.all([
      this.context(actor),
      this.dataScope.resolve(actor),
    ]);
    if (filter.from && filter.to && filter.from > filter.to) {
      throw new BadRequestException("from must be on or before to");
    }
    const employeeId = filter.employeeId ? BigInt(filter.employeeId) : undefined;
    const result = await this.attendance.list({
      companyId: context.companyId,
      ...(scope.kind === "all" ? {} : { employeeIds: scope.employeeIds }),
      ...(scope.kind === "all" && employeeId !== undefined ? { employeeId } : {}),
      ...(scope.kind !== "all" && employeeId !== undefined
        ? { employeeIds: scope.employeeIds.filter((id) => id === employeeId) }
        : {}),
      ...(filter.branchId ? { branchId: BigInt(filter.branchId) } : {}),
      ...(filter.departmentId ? { departmentId: BigInt(filter.departmentId) } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.from ? { from: new Date(`${filter.from}T00:00:00.000Z`) } : {}),
      ...(filter.to ? { to: new Date(`${filter.to}T00:00:00.000Z`) } : {}),
      page: filter.page,
      limit: filter.limit,
    });
    return {
      logs: result.logs.map(serializeAttendanceListItem),
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    };
  }

  async mine(actor: JwtUser, filter: MyAttendanceQueryDto) {
    const context = await this.context(actor);
    const from = filter.from ? new Date(`${filter.from}T00:00:00.000Z`) : undefined;
    const to = filter.to ? new Date(`${filter.to}T00:00:00.000Z`) : undefined;
    if (from && to && from > to) {
      throw new BadRequestException("from must be on or before to");
    }
    const result = await this.attendance.listMine(context.employeeId, {
      ...(filter.status ? { status: filter.status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      page: filter.page,
      limit: filter.limit,
    });
    return {
      logs: result.logs.map(serializeAttendanceLog),
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    };
  }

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
