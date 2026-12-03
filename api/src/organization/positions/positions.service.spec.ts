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
});
