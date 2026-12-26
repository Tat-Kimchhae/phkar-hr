import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { RefreshTokensContract } from "../auth/contracts/refresh-tokens.contract.js";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { UserScopeContext, UsersContract } from "./contracts/users.contract.js";
import { UsersService } from "./users.service.js";

describe("UsersService.resetPassword", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const usersRepo = {
    findMany: fn(),
    findManyRoles: fn(),
    findById: fn(),
    findScopeContextByUserId: fn(),
    findRolesByUserId: fn(),
    replaceRoles: fn(),
    update: fn(),
  };
  const refreshRepo = { revokeAllForUser: fn() };
  const dataScopeService = { resolve: fn() };
  let service: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new UsersService(
      usersRepo as unknown as UsersContract,
      refreshRepo as unknown as RefreshTokensContract,
      dataScopeService as unknown as DataScopeService,
    );
    usersRepo.findById.mockResolvedValue({ id: 8n });
    usersRepo.findScopeContextByUserId.mockResolvedValue({
      employeeId: 80n,
      companyId: 1n,
    } satisfies UserScopeContext);
    usersRepo.findRolesByUserId.mockResolvedValue([]);
    dataScopeService.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
  });

  it("returns paginated user data with roles and linked employee but no secrets", async () => {
    usersRepo.findMany.mockResolvedValue({
      users: [{
        id: 8n,
        employeeId: 80n,
        email: "user@example.com",
        isActive: true,
        mustChangePassword: true,
        lastLoginAt: null,
        roles: ["hr"],
        employee: {
          id: 80n,
          employeeNo: "E080",
          firstName: "User",
          lastName: "Example",
          firstNameKh: "",
          lastNameKh: "",
        },
      }],
      total: 21,
    });

    await expect(service.list({ page: 2, limit: 10 })).resolves.toEqual({
      items: [{
        id: "8",
        employeeId: "80",
        email: "user@example.com",
        isActive: true,
        mustChangePassword: true,
        lastLoginAt: null,
        roles: ["hr"],
        employee: {
          id: "80",
          employeeNo: "E080",
          firstName: "User",
          lastName: "Example",
          firstNameKh: "",
          lastNameKh: "",
        },
      }],
      total: 21,
      page: 2,
      limit: 10,
    });
    expect(usersRepo.findMany).toHaveBeenCalledWith({ page: 2, limit: 10 });
  });

  it("hashes the temporary password, requires a change, and revokes tokens", async () => {
    await service.resetPassword({ id: "9", roles: ["admin"] }, 8n, "temporary-password");
    expect(usersRepo.update).toHaveBeenCalledWith(8n, expect.objectContaining({ mustChangePassword: true }));
    const updateData = usersRepo.update.mock.calls[0][1] as {
      password: string;
    };
    await expect(bcrypt.compare("temporary-password", updateData.password)).resolves.toBe(true);
    expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(8n);
  });

  it("rejects a nonexistent user", async () => {
    usersRepo.findById.mockResolvedValue(null);

    await expect(service.resetPassword({ id: "9", roles: ["admin"] }, 8n, "temporary-password")).rejects.toBeInstanceOf(NotFoundException);
    expect(usersRepo.update).not.toHaveBeenCalled();
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("replaces role names through the users contract", async () => {
    usersRepo.replaceRoles.mockResolvedValue("replaced");

    await expect(service.replaceRoles(8n, ["admin", "hr", "admin"])).resolves.toBeUndefined();
    expect(usersRepo.replaceRoles).toHaveBeenCalledWith(8n, ["admin", "hr"]);
    expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(8n);
  });

  it("rejects unknown role names", async () => {
    usersRepo.replaceRoles.mockResolvedValue("unknown_roles");

    await expect(service.replaceRoles(8n, ["unknown"])).rejects.toBeInstanceOf(BadRequestException);
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("rejects removing the last admin", async () => {
    usersRepo.replaceRoles.mockResolvedValue("last_admin");

    await expect(service.replaceRoles(8n, ["hr"])).rejects.toBeInstanceOf(ConflictException);
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("rejects replacing roles for a nonexistent user", async () => {
    usersRepo.replaceRoles.mockResolvedValue("user_not_found");

    await expect(service.replaceRoles(8n, ["hr"])).rejects.toBeInstanceOf(NotFoundException);
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("forbids HR from resetting an admin's password", async () => {
    usersRepo.findRolesByUserId.mockResolvedValue(["admin"]);

    await expect(service.resetPassword({ id: "9", roles: ["hr"] }, 8n, "temporary-password")).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.update).not.toHaveBeenCalled();
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("lets an admin reset another admin's password", async () => {
    usersRepo.findRolesByUserId.mockResolvedValue(["admin"]);

    await expect(service.resetPassword({ id: "9", roles: ["admin"] }, 8n, "temporary-password")).resolves.toBeUndefined();
    expect(usersRepo.update).toHaveBeenCalled();
  });

  it("forbids resetting a user outside the actor's scope", async () => {
    dataScopeService.resolve.mockResolvedValue({
      kind: "self",
      employeeIds: [10n],
    });

    await expect(
      service.resetPassword({ id: "9", roles: ["hr"] }, 8n, "temporary-password"),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.update).not.toHaveBeenCalled();
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("limits an all scope to the actor's company", async () => {
    usersRepo.findScopeContextByUserId.mockResolvedValue({
      employeeId: 80n,
      companyId: 2n,
    });

    await expect(
      service.resetPassword({ id: "9", roles: ["admin"] }, 8n, "temporary-password"),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(usersRepo.update).not.toHaveBeenCalled();
  });
});
