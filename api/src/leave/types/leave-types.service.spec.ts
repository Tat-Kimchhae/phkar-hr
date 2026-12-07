import { ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveTypesService } from "./leave-types.service.js";

describe("LeaveTypesService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const prisma = { leaveType: { create: fn() } };
  const users = { findScopeContextByUserId: fn() };
  const service = new LeaveTypesService(
    prisma as unknown as PrismaService,
    users as unknown as UsersContract,
  );
  const dto = {
    name: "Annual", daysPerYear: 12, isPaid: true, carryOver: false,
    requiresAttachment: false,
  };

  beforeEach(() => {
    jest.resetAllMocks();
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
  });

  it("maps duplicate company leave type names to conflict", async () => {
    prisma.leaveType.create.mockRejectedValue({ code: "P2002" });
    await expect(service.create({ id: "9", roles: ["hr"] }, dto))
      .rejects.toBeInstanceOf(ConflictException);
  });
});
