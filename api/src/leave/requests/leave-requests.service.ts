import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { DataScopeService } from "../../data-scope/data-scope.service.js";
import { scopeIncludesEmployee } from "../../data-scope/data-scope.types.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import {
  LeaveRequestListQuery,
  LeaveRequestsContract,
} from "../contracts/leave-requests.contract.js";
import { serializeLeaveRequest } from "../leave-mappers.js";
import { countLeaveDays, datesOverlap, validateLeaveDates } from "../leave-rules.js";
import { CreateLeaveRequestDto } from "./dto/create-leave-request.dto.js";
import { LeaveRequestQueryDto, MyLeaveRequestQueryDto } from "./dto/leave-request-query.dto.js";

@Injectable()
export class LeaveRequestsService {
  constructor(
    private readonly requests: LeaveRequestsContract,
    private readonly users: UsersContract,
    private readonly dataScope: DataScopeService,
  ) {}

  async create(actor: JwtUser, dto: CreateLeaveRequestDto) {
    const context = await this.context(actor);
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const leaveTypeId = BigInt(dto.leaveTypeId);
    const created = await this.requests.transaction(async (transaction) => {
      validateLeaveDates(startDate, endDate);
      const startHalf = dto.startHalf ?? false;
      const endHalf = dto.endHalf ?? false;
      const days = countLeaveDays(startDate, endDate, startHalf, endHalf);
      if (days <= 0) throw new BadRequestException("Leave request must include a working day");
      const leaveType = await transaction.findLeaveType(leaveTypeId, context.companyId);
      if (!leaveType) throw new NotFoundException("Leave type not found");
      if (leaveType.maxDaysPerRequest !== null && days > Number(leaveType.maxDaysPerRequest)) {
        throw new BadRequestException("Leave request exceeds the maximum days per request");
      }
      if (leaveType.requiresAttachment && !dto.attachmentPath) {
        throw new BadRequestException("An attachment is required for this leave type");
      }
      const balance = await transaction.ensureBalance(
        context.employeeId, leaveType.id, startDate.getUTCFullYear(), Number(leaveType.daysPerYear),
      );
      const pending = await transaction.sumPendingDays(
        context.employeeId, leaveType.id, startDate.getUTCFullYear(),
      );
      if (balance.entitled - balance.used - pending < days) {
        throw new ConflictException("Insufficient leave balance");
      }
      const overlap = await transaction.findOverlappingRequest(context.employeeId, startDate, endDate);
      if (overlap && datesOverlap(startDate, endDate, overlap.startDate, overlap.endDate)) {
        throw new ConflictException("Leave request overlaps an existing request");
      }
      return transaction.createRequest({
        employeeId: context.employeeId, leaveTypeId, startDate, endDate, startHalf, endHalf, days,
        ...(dto.reason === undefined ? {} : { reason: dto.reason }),
        ...(dto.attachmentPath === undefined ? {} : { attachmentPath: dto.attachmentPath }),
      });
    });
    return serializeLeaveRequest(created);
  }

  async mine(actor: JwtUser, filter: MyLeaveRequestQueryDto) {
    const context = await this.context(actor);
    const result = await this.requests.listMine(context.employeeId, filter);
    return this.serializePage(result, filter.page, filter.limit);
  }

  async list(actor: JwtUser, filter: LeaveRequestQueryDto) {
    const [context, scope] = await Promise.all([this.context(actor), this.dataScope.resolve(actor)]);
    const employeeId = filter.employeeId ? BigInt(filter.employeeId) : undefined;
    const query: LeaveRequestListQuery = {
      companyId: context.companyId,
      ...(scope.kind === "all" ? {} : { employeeIds: scope.employeeIds }),
      ...(scope.kind === "all" && employeeId !== undefined ? { employeeId } : {}),
      ...(scope.kind !== "all" && employeeId !== undefined
        ? { employeeIds: scope.employeeIds.filter((id) => id === employeeId) }
        : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.from ? { from: new Date(filter.from) } : {}),
      ...(filter.to ? { to: new Date(filter.to) } : {}),
      page: filter.page, limit: filter.limit,
    };
    const result = await this.requests.list(query);
    return this.serializePage(result, filter.page, filter.limit);
  }

  async get(actor: JwtUser, id: bigint) {
    const context = await this.context(actor);
    const request = await this.requests.findById(id);
    if (!request || request.employee.companyId !== context.companyId) {
      throw new NotFoundException("Leave request not found");
    }
    const scope = await this.dataScope.resolve(actor);
    if (!scopeIncludesEmployee(scope, request.employeeId)) throw new ForbiddenException();
    return serializeLeaveRequest(request);
  }

  async decide(
    actor: JwtUser,
    id: bigint,
    status: "APPROVED" | "REJECTED",
    reason?: string,
  ) {
    void reason;
    const [context, scope] = await Promise.all([
      this.context(actor),
      this.dataScope.resolve(actor),
    ]);
    const result = await this.requests.decide(async (transaction) => {
      const request = await transaction.lockRequest(id);
      if (!request || request.employee.companyId !== context.companyId) {
        throw new NotFoundException("Leave request not found");
      }
      if (!scopeIncludesEmployee(scope, request.employeeId)) throw new ForbiddenException();
      if (request.employeeId === context.employeeId) {
        throw new ForbiddenException("You cannot decide your own leave request");
      }
      if (request.status !== "PENDING") {
        throw new ConflictException("Leave request is no longer pending");
      }
      if (status === "REJECTED") {
        return transaction.markDecided(id, status, BigInt(actor.id));
      }
      const year = request.startDate.getUTCFullYear();
      const balance = await transaction.lockBalance(request.employeeId, request.leaveTypeId, year);
      if (!balance || balance.entitled - balance.used < Number(request.days)) {
        throw new ConflictException("Insufficient leave balance");
      }
      await transaction.addUsedDays(request.employeeId, request.leaveTypeId, year, Number(request.days));
      return transaction.markDecided(id, status, BigInt(actor.id));
    });
    return serializeLeaveRequest(result);
  }

  approve(actor: JwtUser, id: bigint) {
    return this.decide(actor, id, "APPROVED");
  }

  reject(actor: JwtUser, id: bigint, reason?: string) {
    return this.decide(actor, id, "REJECTED", reason);
  }

  async cancel(actor: JwtUser, id: bigint) {
    const context = await this.context(actor);
    const result = await this.requests.decide(async (transaction) => {
      const request = await transaction.lockRequest(id);
      if (!request || request.employee.companyId !== context.companyId) {
        throw new NotFoundException("Leave request not found");
      }
      if (request.employeeId !== context.employeeId) throw new ForbiddenException();
      if (request.status !== "PENDING") {
        throw new ConflictException("Only pending requests can be cancelled");
      }
      return transaction.markCancelled(id);
    });
    return serializeLeaveRequest(result);
  }

  private async context(actor: JwtUser) {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    return context;
  }

  private serializePage(
    result: { requests: Parameters<typeof serializeLeaveRequest>[0][]; total: number },
    page: number,
    limit: number,
  ) {
    return { requests: result.requests.map(serializeLeaveRequest), total: result.total, page, limit };
  }
}
