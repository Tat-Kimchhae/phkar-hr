import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PrismaUsersRepository } from "./users.repository.js";

describe("PrismaUsersRepository", () => {
  const update = jest.fn<(...args: any[]) => any>();
  const findUnique = jest.fn<(...args: any[]) => any>();
  const findMany = jest.fn<(...args: any[]) => any>();
  const findUsers = jest.fn<(...args: any[]) => any>();
  const countUsers = jest.fn<(...args: any[]) => any>();
  const findRoles = jest.fn<(...args: any[]) => any>();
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
      user: { update, findUnique, findMany: findUsers, count: countUsers },
      role: { findMany: findRoles },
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

  it("returns paginated users with linked employee and role names without secrets", async () => {
    findUsers.mockResolvedValue([{
      id: 3n,
      employeeId: 7n,
      email: "person@example.com",
      isActive: true,
      mustChangePassword: false,
      lastLoginAt: null,
      roleUsers: [{ role: { name: "hr" } }],
      employee: {
        id: 7n,
        employeeNo: "E007",
        firstName: "Person",
        lastName: "Example",
        firstNameKh: "",
        lastNameKh: "",
      },
    }]);
    countUsers.mockResolvedValue(31);

    await expect(repository.findMany({ page: 2, limit: 10, search: "person" })).resolves.toEqual({
      users: [{
        id: 3n,
        employeeId: 7n,
        email: "person@example.com",
        isActive: true,
        mustChangePassword: false,
        lastLoginAt: null,
        roles: ["hr"],
        employee: {
          id: 7n,
          employeeNo: "E007",
          firstName: "Person",
          lastName: "Example",
          firstNameKh: "",
          lastNameKh: "",
        },
      }],
      total: 31,
    });
    expect(findUsers).toHaveBeenCalledWith(expect.objectContaining({
      skip: 10,
      take: 10,
      select: expect.not.objectContaining({ password: true, refreshTokens: expect.anything() }),
    }));
    expect(countUsers).toHaveBeenCalledWith(expect.objectContaining({ where: expect.any(Object) }));
  });

  it("lists roles ordered by name", async () => {
    findRoles.mockResolvedValue([{ id: 1n, name: "admin" }]);
    await expect(repository.findManyRoles()).resolves.toEqual([{ id: 1n, name: "admin" }]);
    expect(findRoles).toHaveBeenCalledWith({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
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
