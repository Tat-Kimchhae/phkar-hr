import { ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { DepartmentsService } from "./departments.service.js";

describe("DepartmentsService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const prisma = {
    branch: { findFirst: fn() },
    department: {
      findFirst: fn(), findMany: fn(), create: fn(), updateMany: fn(),
      deleteMany: fn(), count: fn(),
    },
    employee: { count: fn() },
    position: { count: fn() },
  };
  const users = { findScopeContextByUserId: fn() };
  const user: JwtUser = { id: "9", roles: ["hr"] };
  let service: DepartmentsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new DepartmentsService(
      prisma as unknown as PrismaService,
      users as unknown as UsersContract,
    );
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 90n, companyId: 1n });
  });

  it("rejects a parent loop", async () => {
    prisma.department.findFirst
      .mockResolvedValueOnce({ id: 5n })
      .mockResolvedValueOnce({ id: 8n })
      .mockResolvedValueOnce({ parentId: 5n });
    prisma.branch.findFirst.mockResolvedValue({ id: 7n });
    await expect(service.update(user, 5n, {
      branchId: "7",
      parentId: "8",
      name: "Engineering",
    })).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.department.updateMany).not.toHaveBeenCalled();
  });

  it("blocks deletion when the department has positions", async () => {
    prisma.department.findFirst.mockResolvedValue({ id: 5n });
    prisma.department.count.mockResolvedValue(0);
    prisma.employee.count.mockResolvedValue(0);
    prisma.position.count.mockResolvedValue(1);
    await expect(service.delete(user, 5n)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.department.deleteMany).not.toHaveBeenCalled();
  });
});
