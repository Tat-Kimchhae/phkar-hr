import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { scopeIncludesEmployee } from "../data-scope/data-scope.types.js";
import type { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { AttendanceCorrectionsContract } from "./contracts/attendance-corrections.contract.js";
import type {
  AttendanceCorrectionListQuery,
  AttendanceCorrectionRecord,
} from "./contracts/attendance-corrections.contract.js";
import { serializeAttendanceCorrection } from "./attendance-mappers.js";
import {
  AttendanceCorrectionQueryDto,
  CreateAttendanceCorrectionDto,
  MyAttendanceCorrectionQueryDto,
} from "./dto/attendance-correction.dto.js";
import { workDateFor } from "./attendance-rules.js";

@Injectable()
export class AttendanceCorrectionsService {
  constructor(
    private readonly corrections: AttendanceCorrectionsContract,
    private readonly attendance: AttendanceContract,
    private readonly users: UsersContract,
    private readonly dataScope: DataScopeService,
  ) {}

  async create(actor: JwtUser, dto: CreateAttendanceCorrectionDto) {
    const context = await this.context(actor);
    if (!dto.requestedCheckIn && !dto.requestedCheckOut) {
      throw new BadRequestException("Provide a check-in or a check-out time");
    }

    const workDate = new Date(`${dto.workDate}T00:00:00.000Z`);
    if (workDate > workDateFor(new Date())) {
      throw new BadRequestException("Cannot correct a future date");
    }
    const requestedCheckIn = dto.requestedCheckIn
      ? new Date(dto.requestedCheckIn)
      : undefined;
    const requestedCheckOut = dto.requestedCheckOut
      ? new Date(dto.requestedCheckOut)
      : undefined;
    if (
      (requestedCheckIn && workDateFor(requestedCheckIn).getTime() !== workDate.getTime()) ||
      (requestedCheckOut && workDateFor(requestedCheckOut).getTime() !== workDate.getTime())
    ) {
      throw new BadRequestException("Requested times must be on the work date");
    }
    if (requestedCheckIn && requestedCheckOut && requestedCheckOut <= requestedCheckIn) {
      throw new BadRequestException("Check-out must be after check-in");
    }

    const created = await this.corrections.create({
      employeeId: context.employeeId,
      workDate,
      ...(requestedCheckIn ? { requestedCheckIn } : {}),
      ...(requestedCheckOut ? { requestedCheckOut } : {}),
      reason: dto.reason,
    });
    if (!created) {
      throw new ConflictException("A pending correction already exists for this date");
    }
    return serializeAttendanceCorrection(created);
  }

  async mine(actor: JwtUser, filter: MyAttendanceCorrectionQueryDto) {
    const context = await this.context(actor);
    const from = filter.from ? new Date(filter.from) : undefined;
    const to = filter.to ? new Date(filter.to) : undefined;
    this.validateDateRange(from, to);
    const result = await this.corrections.listMine(context.employeeId, {
      ...(filter.status ? { status: filter.status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      page: filter.page,
      limit: filter.limit,
    });
    return this.serializePage(result, filter.page, filter.limit);
  }

  async list(actor: JwtUser, filter: AttendanceCorrectionQueryDto) {
    const [context, scope] = await Promise.all([
      this.context(actor),
      this.dataScope.resolve(actor),
    ]);
    const employeeId = filter.employeeId ? BigInt(filter.employeeId) : undefined;
    const from = filter.from ? new Date(filter.from) : undefined;
    const to = filter.to ? new Date(filter.to) : undefined;
    this.validateDateRange(from, to);
    const query: AttendanceCorrectionListQuery = {
      companyId: context.companyId,
      ...(scope.kind === "all" ? {} : { employeeIds: scope.employeeIds }),
      ...(scope.kind === "all" && employeeId !== undefined ? { employeeId } : {}),
      ...(scope.kind !== "all" && employeeId !== undefined
        ? { employeeIds: scope.employeeIds.filter((id) => id === employeeId) }
        : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      page: filter.page,
      limit: filter.limit,
    };
    const result = await this.corrections.list(query);
    return this.serializePage(result, filter.page, filter.limit);
  }

  approve(actor: JwtUser, id: bigint) {
    return this.decide(actor, id, "APPROVED");
  }

  reject(actor: JwtUser, id: bigint) {
    return this.decide(actor, id, "REJECTED");
  }

  private async decide(
    actor: JwtUser,
    id: bigint,
    status: "APPROVED" | "REJECTED",
  ) {
    const [context, scope] = await Promise.all([
      this.context(actor),
      this.dataScope.resolve(actor),
    ]);
    const result = await this.corrections.decide(async (transaction) => {
      const correction = await transaction.lockCorrection(id);
      if (!correction || correction.employee.companyId !== context.companyId) {
        throw new NotFoundException("Correction not found");
      }
      if (!scopeIncludesEmployee(scope, correction.employeeId)) {
        throw new ForbiddenException();
      }
      if (correction.employeeId === context.employeeId) {
        throw new ForbiddenException("You cannot decide your own correction");
      }
      if (correction.status !== "PENDING") {
        throw new ConflictException("Correction is no longer pending");
      }
      const decidedBy = BigInt(actor.id);
      if (status === "REJECTED") {
        return transaction.markDecided(id, status, decidedBy);
      }

      const log = await transaction.findLog(correction.employeeId, correction.workDate);
      const checkIn = correction.requestedCheckIn ?? log?.checkIn ?? null;
      const checkOut = correction.requestedCheckOut ?? log?.checkOut ?? null;
      if (checkIn && checkOut && checkOut <= checkIn) {
        throw new ConflictException("Corrected times are not valid");
      }
      const attendanceLogId = await transaction.applyToLog(correction, decidedBy, {
        checkIn,
        checkOut,
      });
      return transaction.markDecided(id, status, decidedBy, attendanceLogId);
    });
    return serializeAttendanceCorrection(result);
  }

  private async context(actor: JwtUser) {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    return context;
  }

  private validateDateRange(from?: Date, to?: Date) {
    if (from && to && from > to) {
      throw new BadRequestException("from must be on or before to");
    }
  }

  private serializePage(
    result: { corrections: AttendanceCorrectionRecord[]; total: number },
    page: number,
    limit: number,
  ) {
    return {
      corrections: result.corrections.map(serializeAttendanceCorrection),
      total: result.total,
      page,
      limit,
    };
  }
}
