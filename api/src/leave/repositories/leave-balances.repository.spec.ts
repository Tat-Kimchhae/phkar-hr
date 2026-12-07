import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PrismaLeaveBalancesRepository } from "./leave-balances.repository.js";

describe("PrismaLeaveBalancesRepository", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const transaction = {
    leaveType: { findMany: fn() },
    leaveBalance: { upsert: fn(), findMany: fn() },
    leaveRequest: { groupBy: fn() },
  };
  const prisma = { $transaction: fn() };
  let repository: PrismaLeaveBalancesRepository;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((work: any) => work(transaction));
    transaction.leaveType.findMany.mockResolvedValue([{ id: 3n, name: "Annual", daysPerYear: 12 }]);
    transaction.leaveBalance.upsert.mockResolvedValue({ entitled: 12, used: 2 });
    transaction.leaveBalance.findMany.mockResolvedValue([{
      leaveTypeId: 3n, entitled: 12, used: 2, leaveType: { id: 3n, name: "Annual" },
    }]);
    transaction.leaveRequest.groupBy.mockResolvedValue([{ leaveTypeId: 3n, _sum: { days: 3 } }]);
    repository = new PrismaLeaveBalancesRepository(prisma as unknown as PrismaService);
  });

  it("creates missing balances from company entitlements and includes pending days", async () => {
    await expect(repository.getBalances(7n, 1n, 2026)).resolves.toEqual([{
      leaveType: { id: 3n, name: "Annual" }, entitled: 12, used: 2, pending: 3,
    }]);
    expect(transaction.leaveBalance.upsert).toHaveBeenCalledWith({
      where: { employeeId_leaveTypeId_year: { employeeId: 7n, leaveTypeId: 3n, year: 2026 } },
      create: { employeeId: 7n, leaveTypeId: 3n, year: 2026, entitled: 12 },
      update: {},
    });
  });
});
