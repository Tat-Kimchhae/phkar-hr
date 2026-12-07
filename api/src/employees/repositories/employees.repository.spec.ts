import { ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PrismaEmployeesRepository } from "./employees.repository.js";

describe("PrismaEmployeesRepository", () => {
  const findMany = jest.fn<(...args: any[]) => any>();
  const transaction = {
    employee: {
      create: jest.fn<(...args: any[]) => any>(),
      findFirst: jest.fn<(...args: any[]) => any>(),
      update: jest.fn<(...args: any[]) => any>(),
    },
    user: {
      create: jest.fn<(...args: any[]) => any>(),
      update: jest.fn<(...args: any[]) => any>(),
    },
    role: { findUnique: jest.fn<(...args: any[]) => any>() },
    roleUser: {
      create: jest.fn<(...args: any[]) => any>(),
      findFirst: jest.fn<(...args: any[]) => any>(),
      count: jest.fn<(...args: any[]) => any>(),
    },
    refreshToken: { updateMany: jest.fn<(...args: any[]) => any>() },
  };
  const $transaction = jest.fn<(...args: any[]) => any>();
  let repository: PrismaEmployeesRepository;

  beforeEach(() => {
    jest.resetAllMocks();
    repository = new PrismaEmployeesRepository({
      employee: { findMany },
      $transaction,
    } as unknown as PrismaService);
    $transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
  });

  it("returns ids of active direct reports only", async () => {
    findMany.mockResolvedValue([{ id: 2n }, { id: 3n }]);

    await expect(repository.findDirectReportIds(1n)).resolves.toEqual([2n, 3n]);
    expect(findMany).toHaveBeenCalledWith({
      where: { managerId: 1n, status: "ACTIVE" },
      select: { id: true },
    });
  });

  it("creates the employee, user, and employee role in one transaction", async () => {
    transaction.employee.create.mockResolvedValue({ id: 3n });
    transaction.user.create.mockResolvedValue({ id: 4n });
    transaction.role.findUnique.mockResolvedValue({ id: 5n });

    await repository.createWithAccount(
      {
        employeeNo: "E-1", firstName: "Ada", lastName: "Lovelace",
        firstNameKh: "AdaKh", lastNameKh: "LovelaceKh", email: "ada@example.com",
        hireDate: new Date("2026-01-01"), branchId: 1n, departmentId: 2n,
        positionId: 3n, managerId: null, companyId: 7n,
      },
      { email: "ada@example.com", password: "hash", isActive: true, mustChangePassword: true },
    );

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(transaction.employee.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ companyId: 7n, status: "ACTIVE" }),
    });
    expect(transaction.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        employeeId: 3n, email: "ada@example.com", mustChangePassword: true,
      }),
    });
    expect(transaction.roleUser.create).toHaveBeenCalledWith({
      data: { userId: 4n, roleId: 5n },
    });
  });

  it("deactivates the linked account and revokes refresh tokens on termination", async () => {
    transaction.employee.findFirst.mockResolvedValue({ id: 3n, user: { id: 4n } });
    transaction.employee.update.mockResolvedValue({ id: 3n, status: "TERMINATED" });

    await repository.terminate(3n, 7n, new Date("2026-02-01"), "Resigned");

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 4n }, data: { isActive: false },
    });
    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 4n, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("does not terminate the only active admin", async () => {
    transaction.employee.findFirst.mockResolvedValue({ id: 3n, user: { id: 4n } });
    transaction.roleUser.findFirst.mockResolvedValue({ id: 6n });
    transaction.roleUser.count.mockResolvedValue(0);

    await expect(
      repository.terminate(3n, 7n, new Date("2026-02-01"), "Resigned"),
    ).rejects.toThrow(new ConflictException("Cannot terminate the last admin"));

    expect(transaction.employee.update).not.toHaveBeenCalled();
    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(transaction.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it("terminates an admin when another active company admin exists", async () => {
    transaction.employee.findFirst.mockResolvedValue({ id: 3n, user: { id: 4n } });
    transaction.roleUser.findFirst.mockResolvedValue({ id: 6n });
    transaction.roleUser.count.mockResolvedValue(1);
    transaction.employee.update.mockResolvedValue({ id: 3n, status: "TERMINATED" });

    await expect(
      repository.terminate(3n, 7n, new Date("2026-02-01"), "Resigned"),
    ).resolves.toMatchObject({ status: "TERMINATED" });

    expect(transaction.roleUser.count).toHaveBeenCalledWith({
      where: {
        userId: { not: 4n },
        role: { name: "admin" },
        user: { isActive: true, employee: { companyId: 7n } },
      },
    });
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: 4n }, data: { isActive: false },
    });
  });
});
