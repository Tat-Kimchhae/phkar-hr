import {
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { BranchesService } from "./branches.service.js";

describe("BranchesService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const prisma = {
    branch: { findFirst: fn(), findMany: fn(), create: fn(), updateMany: fn(), deleteMany: fn() },
    department: { count: fn() },
    employee: { count: fn() },
  };
  const users = { findScopeContextByUserId: fn() };
  const user: JwtUser = { id: "9", roles: ["hr"] };
  let service: BranchesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new BranchesService(
      prisma as unknown as PrismaService,
      users as unknown as UsersContract,
    );
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 90n, companyId: 1n });
  });

  it("returns 404 for another company's branch", async () => {
    prisma.branch.findFirst.mockResolvedValue(null);
    await expect(service.get(user, 22n)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.branch.findFirst).toHaveBeenCalledWith({
      where: { id: 22n, companyId: 1n },
    });
  });

  it("maps duplicate branch names to 409", async () => {
    prisma.branch.create.mockRejectedValue({ code: "P2002" });
    await expect(service.create(user, { name: "HQ" })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("blocks deletion when the branch has departments", async () => {
    prisma.branch.findFirst.mockResolvedValue({ id: 3n });
    prisma.department.count.mockResolvedValue(1);
    prisma.employee.count.mockResolvedValue(0);
    await expect(service.delete(user, 3n)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.branch.deleteMany).not.toHaveBeenCalled();
  });
});
