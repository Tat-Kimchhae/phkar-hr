import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";
import { LeaveBalancesContract, LeaveBalanceSummary } from "../contracts/leave-balances.contract.js";

@Injectable()
export class PrismaLeaveBalancesRepository implements LeaveBalancesContract {
  constructor(private readonly prisma: PrismaService) {}

  getBalances(employeeId: bigint, companyId: bigint, year: number): Promise<LeaveBalanceSummary[]> {
    return this.prisma.$transaction(async (transaction) => {
      const types = await transaction.leaveType.findMany({
        where: { companyId },
        select: { id: true, name: true, daysPerYear: true },
      });
      for (const type of types) {
        await transaction.leaveBalance.upsert({
          where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId: type.id, year } },
          create: { employeeId, leaveTypeId: type.id, year, entitled: type.daysPerYear },
          update: {},
        });
      }
      const balances = await transaction.leaveBalance.findMany({
        where: { employeeId, year, leaveType: { companyId } },
        include: { leaveType: { select: { id: true, name: true } } },
      });
      const pending = await transaction.leaveRequest.groupBy({
        by: ["leaveTypeId"],
        where: {
          employeeId, status: "PENDING",
          startDate: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) },
        },
        _sum: { days: true },
      });
      const pendingByType = new Map(pending.map((item) => [item.leaveTypeId, Number(item._sum.days ?? 0)]));
      return balances.map((balance) => ({
        leaveType: balance.leaveType,
        entitled: Number(balance.entitled),
        used: Number(balance.used),
        pending: pendingByType.get(balance.leaveTypeId) ?? 0,
      }));
    });
  }
}
