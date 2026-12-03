import { ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { PositionsService } from "./positions.service.js";

describe("PositionsService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const prisma = {
    department: { findFirst: fn() },
    position: {
      findFirst: fn(), findMany: fn(), create: fn(), updateMany: fn(), deleteMany: fn(),
    },
    employee: { count: fn() },
  };
  const users = { findScopeContextByUserId: fn() };
  const user: JwtUser = { id: "9", roles: ["hr"] };
  let service: PositionsService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PositionsService(
      prisma as unknown as PrismaService,
      users as unknown as UsersContract,
    );
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 90n, companyId: 1n });
  });

  it("blocks deletion when the position has employees", async () => {
    prisma.position.findFirst.mockResolvedValue({ id: 4n });
    prisma.employee.count.mockResolvedValue(2);
    await expect(service.delete(user, 4n)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.position.deleteMany).not.toHaveBeenCalled();
  });

  it("blocks changing the department when employees hold the position", async () => {
    prisma.position.findFirst.mockResolvedValue({ id: 4n, departmentId: 3n });
    prisma.employee.count.mockResolvedValue(1);

    await expect(
      service.update(user, 4n, { departmentId: "5", title: "Engineer" }),
    ).rejects.toThrow(new ConflictException("Position has employees; reassign them first"));

    expect(prisma.position.updateMany).not.toHaveBeenCalled();
  });

  it("allows a title change when employees hold the position", async () => {
    prisma.position.findFirst.mockResolvedValue({ id: 4n, departmentId: 3n });
    prisma.employee.count.mockResolvedValue(1);
    prisma.department.findFirst.mockResolvedValue({ id: 3n });
    prisma.position.updateMany.mockResolvedValue({ count: 1 });

    await expect(
      service.update(user, 4n, { departmentId: "3", title: "Senior Engineer" }),
    ).resolves.toBeDefined();

    expect(prisma.employee.count).not.toHaveBeenCalled();
    expect(prisma.position.updateMany).toHaveBeenCalledWith({
      where: { id: 4n, department: { branch: { companyId: 1n } } },
      data: { departmentId: 3n, title: "Senior Engineer" },
    });
  });
});
