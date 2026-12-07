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
import { findContainingLocation, MAX_ACCURACY_M, workDateFor } from "./attendance-rules.js";

@Injectable()
export class AttendanceService {
  constructor(
    private readonly attendance: AttendanceContract,
    private readonly users: UsersContract,
  ) {}

  async checkIn(actor: JwtUser, dto: CheckInDto) {
    const context = await this.context(actor);
    const location = await this.validateLocation(context.employeeId, dto);
    const workDate = workDateFor(new Date());
    const created = await this.attendance.createCheckIn({
      employeeId: context.employeeId,
      locationId: location.id,
      workDate,
      checkIn: new Date(),
      lat: dto.latitude,
      lng: dto.longitude,
      accuracyM: dto.accuracyM,
      isMockLocation: false,
      ...(dto.deviceId === undefined ? {} : { deviceId: dto.deviceId }),
      method: dto.method ?? "WEB",
      status: "PRESENT",
    });
    if (!created) throw new ConflictException("Already checked in today");
    return serializeAttendanceLog(created);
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
