import { ConflictException, ForbiddenException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { CompanyService } from "./company.service.js";

describe("CompanyService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const prisma = { company: { findFirst: fn(), updateMany: fn() } };
  const users = { findScopeContextByUserId: fn() };
  const user: JwtUser = { id: "9", roles: ["hr"] };
  let service: CompanyService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new CompanyService(
      prisma as unknown as PrismaService,
      users as unknown as UsersContract,
    );
    users.findScopeContextByUserId.mockResolvedValue({
      employeeId: 90n,
      companyId: 1n,
    });
  });

  it("forbids callers without an employee", async () => {
    users.findScopeContextByUserId.mockResolvedValue(null);
    await expect(service.get(user)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.company.findFirst).not.toHaveBeenCalled();
  });

  it("maps unique company updates to 409", async () => {
    prisma.company.updateMany.mockRejectedValue({ code: "P2002" });
    await expect(
      service.update(user, { name: "Acme", taxId: "T1", defaultCurrency: "USD" }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
