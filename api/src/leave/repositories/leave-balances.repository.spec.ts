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

  it("converts Decimal values to numbers and preserves a zero entitlement", async () => {
    transaction.leaveType.findMany.mockResolvedValue([
      { id: 3n, name: "Annual", daysPerYear: 18 },
      { id: 4n, name: "Unpaid", daysPerYear: 0 },
    ]);
    transaction.leaveBalance.findMany.mockResolvedValue([
      {
        leaveTypeId: 3n,
        entitled: { valueOf: () => 18.5 },
        used: { valueOf: () => 2.25 },
        leaveType: { id: 3n, name: "Annual" },
      },
      {
        leaveTypeId: 4n,
        entitled: { valueOf: () => 0 },
        used: { valueOf: () => 0 },
        leaveType: { id: 4n, name: "Unpaid" },
      },
    ]);
    transaction.leaveRequest.groupBy.mockResolvedValue([
      { leaveTypeId: 3n, _sum: { days: { valueOf: () => 0.5 } } },
    ]);

    await expect(repository.getBalances(7n, 1n, 2026)).resolves.toEqual([
      { leaveType: { id: 3n, name: "Annual" }, entitled: 18.5, used: 2.25, pending: 0.5 },
      { leaveType: { id: 4n, name: "Unpaid" }, entitled: 0, used: 0, pending: 0 },
    ]);
    expect(transaction.leaveBalance.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { employeeId_leaveTypeId_year: { employeeId: 7n, leaveTypeId: 4n, year: 2026 } },
      create: { employeeId: 7n, leaveTypeId: 4n, year: 2026, entitled: 0 },
    }));
  });

  it("uses the requested year and scopes balance reads and upserts to the employee and company", async () => {
    await repository.getBalances(27n, 5n, 2027);

    expect(transaction.leaveType.findMany).toHaveBeenCalledWith({
      where: { companyId: 5n },
      select: { id: true, name: true, daysPerYear: true },
    });
    expect(transaction.leaveBalance.upsert).toHaveBeenCalledWith({
      where: { employeeId_leaveTypeId_year: { employeeId: 27n, leaveTypeId: 3n, year: 2027 } },
      create: { employeeId: 27n, leaveTypeId: 3n, year: 2027, entitled: 12 },
      update: {},
    });
    expect(transaction.leaveBalance.findMany).toHaveBeenCalledWith({
      where: { employeeId: 27n, year: 2027, leaveType: { companyId: 5n } },
      include: { leaveType: { select: { id: true, name: true } } },
    });
    expect(transaction.leaveRequest.groupBy).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        employeeId: 27n,
        startDate: { gte: new Date("2027-01-01T00:00:00.000Z"), lt: new Date("2028-01-01T00:00:00.000Z") },
      }),
    }));
  });

  it("uses the same unique upsert key for repeated reads so an existing balance is retained", async () => {
    await repository.getBalances(7n, 1n, 2026);
    await repository.getBalances(7n, 1n, 2026);

    expect(transaction.leaveBalance.upsert).toHaveBeenCalledTimes(2);
    expect(transaction.leaveBalance.upsert.mock.calls[0][0]).toEqual(
      transaction.leaveBalance.upsert.mock.calls[1][0],
    );
    expect(transaction.leaveBalance.upsert.mock.calls[1][0]).toEqual(expect.objectContaining({
      where: { employeeId_leaveTypeId_year: { employeeId: 7n, leaveTypeId: 3n, year: 2026 } },
      update: {},
    }));
  });
});
