import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { RefreshTokensContract } from "../auth/contracts/refresh-tokens.contract.js";
import { UsersContract } from "./contracts/users.contract.js";
import { UsersService } from "./users.service.js";

describe("UsersService.resetPassword", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const usersRepo = { findById: fn(), replaceRoles: fn(), update: fn() };
  const refreshRepo = { revokeAllForUser: fn() };
  let service: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new UsersService(
      usersRepo as unknown as UsersContract,
      refreshRepo as unknown as RefreshTokensContract,
    );
    usersRepo.findById.mockResolvedValue({ id: 8n });
  });

  it("hashes the temporary password, requires a change, and revokes tokens", async () => {
    await expect(
      service.resetPassword(8n, "temporary-password"),
    ).resolves.toBeUndefined();

    expect(usersRepo.update).toHaveBeenCalledWith(
      8n,
      expect.objectContaining({ mustChangePassword: true }),
    );
    const updateData = usersRepo.update.mock.calls[0][1] as {
      password: string;
    };
    await expect(
      bcrypt.compare("temporary-password", updateData.password),
    ).resolves.toBe(true);
    expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(8n);
  });

  it("rejects a nonexistent user", async () => {
    usersRepo.findById.mockResolvedValue(null);

    await expect(
      service.resetPassword(8n, "temporary-password"),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(usersRepo.update).not.toHaveBeenCalled();
    expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
  });

  it("replaces role names through the users contract", async () => {
    usersRepo.replaceRoles.mockResolvedValue("replaced");

    await expect(
      service.replaceRoles(8n, ["admin", "hr", "admin"]),
    ).resolves.toBeUndefined();
    expect(usersRepo.replaceRoles).toHaveBeenCalledWith(8n, ["admin", "hr"]);
  });

  it("rejects unknown role names", async () => {
    usersRepo.replaceRoles.mockResolvedValue("unknown_roles");

    await expect(service.replaceRoles(8n, ["unknown"])).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects removing the last admin", async () => {
    usersRepo.replaceRoles.mockResolvedValue("last_admin");

    await expect(service.replaceRoles(8n, ["hr"])).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects replacing roles for a nonexistent user", async () => {
    usersRepo.replaceRoles.mockResolvedValue("user_not_found");

    await expect(service.replaceRoles(8n, ["hr"])).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
