import { Injectable } from "@nestjs/common";
import { Prisma, LeaveRequestStatus } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  LeaveRequestData,
  LeaveDecisionTransaction,
  LeaveRequestDetail,
  LeaveRequestListQuery,
  LeaveRequestRecord,
  LeaveRequestTransaction,
  LeaveRequestsContract,
} from "../contracts/leave-requests.contract.js";

const requestSelection = {
  id: true, employeeId: true, leaveTypeId: true, startDate: true, endDate: true,
  startHalf: true, endHalf: true, days: true, reason: true, attachmentPath: true, status: true, createdAt: true,
  leaveType: { select: { id: true, name: true } },
} as const;

@Injectable()
export class PrismaLeaveRequestsRepository extends LeaveRequestsContract {
  constructor(private readonly prisma: PrismaService) { super(); }

  transaction<T>(work: (transaction: LeaveRequestTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work({
      findLeaveType: (id, companyId) => tx.leaveType.findFirst({ where: { id, companyId } }),
      ensureBalance: async (employeeId, leaveTypeId, year, entitled) => {
        const row = await tx.leaveBalance.upsert({
          where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
          create: { employeeId, leaveTypeId, year, entitled },
          update: {},
        });
        return { entitled: Number(row.entitled), used: Number(row.used) };
      },
      sumPendingDays: async (employeeId, leaveTypeId, year) => {
        const result = await tx.leaveRequest.aggregate({
          where: {
            employeeId, leaveTypeId, status: "PENDING",
            startDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) },
          },
          _sum: { days: true },
        });
        return Number(result._sum.days ?? 0);
      },
      findOverlappingRequest: (employeeId, startDate, endDate) =>
        tx.leaveRequest.findFirst({
          where: {
            employeeId, status: { in: ["PENDING", "APPROVED"] },
            startDate: { lte: endDate }, endDate: { gte: startDate },
          },
          select: { startDate: true, endDate: true },
        }),
      createRequest: async (data) => tx.leaveRequest.create({
        data: { ...data, status: "PENDING" },
        select: requestSelection,
      }),
    }));
  }

  decide<T>(work: (transaction: LeaveDecisionTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work({
      lockRequest: async (id) => {
        await tx.$queryRaw`SELECT id FROM leave_requests WHERE id = ${id} FOR UPDATE`;
        return tx.leaveRequest.findUnique({
          where: { id },
          select: { ...requestSelection, employee: { select: { companyId: true } } },
        });
      },
      lockBalance: async (employeeId, leaveTypeId, year) => {
        await tx.$queryRaw`SELECT id FROM leave_balances WHERE employee_id = ${employeeId} AND leave_type_id = ${leaveTypeId} AND year = ${year} FOR UPDATE`;
        const row = await tx.leaveBalance.findUnique({
          where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
          select: { entitled: true, used: true },
        });
        return row ? { entitled: Number(row.entitled), used: Number(row.used) } : null;
      },
      markDecided: (id, status, approvedBy) => tx.leaveRequest.update({
        where: { id },
        data: { status, approvedBy, approvedAt: new Date() },
        select: requestSelection,
      }),
      markCancelled: (id) => tx.leaveRequest.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
        select: requestSelection,
      }),
      addUsedDays: async (employeeId, leaveTypeId, year, days) => {
        await tx.leaveBalance.update({
          where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
          data: { used: { increment: days } },
        });
      },
    }));
  }

  async list(query: LeaveRequestListQuery) {
    const where: Prisma.LeaveRequestWhereInput = {
      employee: { companyId: query.companyId },
      ...(query.employeeIds ? { employeeId: { in: query.employeeIds } } : {}),
      ...(query.employeeId !== undefined ? { employeeId: query.employeeId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to ? {
        startDate: { ...(query.to ? { lte: query.to } : {}) },
        endDate: { ...(query.from ? { gte: query.from } : {}) },
      } : {}),
    };
    return this.findMany(where, query.page, query.limit);
  }

  listMine(employeeId: bigint, filter: { status?: LeaveRequestStatus; page: number; limit: number }) {
    return this.findMany(
      { employeeId, ...(filter.status ? { status: filter.status } : {}) },
      filter.page,
      filter.limit,
    );
  }

  findById(id: bigint): Promise<LeaveRequestDetail | null> {
    return this.prisma.leaveRequest.findUnique({
      where: { id },
      select: { ...requestSelection, employee: { select: { companyId: true } } },
    });
  }

  private async findMany(where: Prisma.LeaveRequestWhereInput, page: number, limit: number) {
    const [requests, total] = await this.prisma.$transaction([
      this.prisma.leaveRequest.findMany({
        where, select: requestSelection, orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit, take: limit,
      }),
      this.prisma.leaveRequest.count({ where }),
    ]);
    return { requests: requests as LeaveRequestRecord[], total };
  }
}
