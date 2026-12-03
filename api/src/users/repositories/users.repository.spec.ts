import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PrismaUsersRepository } from "./users.repository.js";

describe("PrismaUsersRepository", () => {
  const update = jest.fn<(...args: any[]) => any>();
  const findUnique = jest.fn<(...args: any[]) => any>();
  const findMany = jest.fn<(...args: any[]) => any>();
  const transaction = {
    user: { findUnique: jest.fn<(...args: any[]) => any>() },
    role: { findMany: jest.fn<(...args: any[]) => any>() },
    roleUser: {
      findMany: jest.fn<(...args: any[]) => any>(),
      findFirst: jest.fn<(...args: any[]) => any>(),
      count: jest.fn<(...args: any[]) => any>(),
      deleteMany: jest.fn<(...args: any[]) => any>(),
      createMany: jest.fn<(...args: any[]) => any>(),
    },
  };
  const $transaction = jest.fn<(...args: any[]) => any>();
  let repository: PrismaUsersRepository;

  beforeEach(() => {
    jest.resetAllMocks();
    repository = new PrismaUsersRepository({
      user: { update, findUnique },
      roleUser: { findMany },
      $transaction,
    } as unknown as PrismaService);
    $transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
  });

  it("persists mustChangePassword updates", async () => {
    update.mockResolvedValue({ id: 1n, mustChangePassword: false });

    await repository.update(1n, { mustChangePassword: false });

    expect(update).toHaveBeenCalledWith({
      where: { id: 1n },
      data: { mustChangePassword: false },
    });
  });

  it("finds role names for a user", async () => {
    findMany.mockResolvedValue([{ role: { name: "admin" } }]);

    await expect(repository.findRolesByUserId(1n)).resolves.toEqual(["admin"]);
    expect(findMany).toHaveBeenCalledWith({
      where: { userId: 1n },
      select: { role: { select: { name: true } } },
    });
  });

  it("finds employee and company context for scope resolution", async () => {
    findUnique.mockResolvedValue({
      employee: { id: 4n, companyId: 7n },
    });

    await expect(repository.findScopeContextByUserId(1n)).resolves.toEqual({
      employeeId: 4n,
      companyId: 7n,
    });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 1n },
      select: { employee: { select: { id: true, companyId: true } } },
    });
  });

  it("returns null when the user has no employee", async () => {
    findUnique.mockResolvedValue({ employee: null });

    await expect(repository.findScopeContextByUserId(1n)).resolves.toBeNull();
  });

  it("replaces role rows inside a transaction", async () => {
    transaction.user.findUnique.mockResolvedValue({ id: 1n });
    transaction.role.findMany.mockResolvedValue([{ id: 4n, name: "hr" }]);
    transaction.roleUser.findFirst.mockResolvedValue(null);

    await expect(repository.replaceRoles(1n, ["hr"])).resolves.toBe("replaced");

    expect($transaction).toHaveBeenCalledTimes(1);
    expect(transaction.roleUser.deleteMany).toHaveBeenCalledWith({
      where: { userId: 1n },
    });
    expect(transaction.roleUser.createMany).toHaveBeenCalledWith({
      data: [{ userId: 1n, roleId: 4n }],
    });
  });

  it("does not remove the last admin", async () => {
    transaction.user.findUnique.mockResolvedValue({ id: 1n });
    transaction.role.findMany.mockResolvedValue([{ id: 5n, name: "hr" }]);
    transaction.roleUser.findFirst.mockResolvedValue({ id: 2n });
    transaction.roleUser.count.mockResolvedValue(1);

    await expect(repository.replaceRoles(1n, ["hr"])).resolves.toBe("last_admin");
    expect(transaction.roleUser.deleteMany).not.toHaveBeenCalled();
    expect(transaction.roleUser.createMany).not.toHaveBeenCalled();
  });
});
