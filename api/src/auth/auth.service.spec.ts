import { UnauthorizedException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AuthService } from "./auth.service.js";
import { RefreshTokensContract } from "./contracts/refresh-tokens.contract.js";
import { TokenService } from "./token.service.js";
import { describe, it, expect, jest, beforeEach } from "@jest/globals";

describe("AuthService.login", () => {
  let service: AuthService;

  const fn = () => jest.fn<(...args: any[]) => any>();

  const usersRepo = { findByEmail: fn(), update: fn() };
  const refreshRepo = { create: fn() };
  const tokens = {
    signAccess: fn(),
    generateRefresh: fn(),
    hash: fn(),
    refreshExpiresAt: fn(),
  };

  const makeUser = async (overrides = {}) => ({
    id: 1n,
    employeeId: null,
    email: "a@b.com",
    password: await bcrypt.hash("secret", 4),
    isActive: true,
    lastLoginAt: null,
    ...overrides,
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersContract, useValue: usersRepo },
        { provide: RefreshTokensContract, useValue: refreshRepo },
        { provide: TokenService, useValue: tokens },
      ],
    }).compile();
    service = moduleRef.get(AuthService);
  });

  it("returns tokens and stores only the refresh token hash", async () => {
    usersRepo.findByEmail.mockResolvedValue(await makeUser());
    tokens.generateRefresh.mockReturnValue("raw-refresh");
    tokens.hash.mockReturnValue("hashed");
    tokens.refreshExpiresAt.mockReturnValue(new Date());
    tokens.signAccess.mockResolvedValue("access");

    const result = await service.login("a@b.com", "secret");

    expect(result).toEqual({
      accessToken: "access",
      refreshToken: "raw-refresh",
    });
    expect(refreshRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 1n, tokenHash: "hashed" }),
    );
    expect(usersRepo.update).toHaveBeenCalledWith(1n, {
      lastLoginAt: expect.any(Date),
    });
  });

  it("rejects a wrong password", async () => {
    usersRepo.findByEmail.mockResolvedValue(await makeUser());
    await expect(service.login("a@b.com", "wrong")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(refreshRepo.create).not.toHaveBeenCalled();
  });

  it("rejects an unknown email", async () => {
    usersRepo.findByEmail.mockResolvedValue(null);
    await expect(service.login("x@y.com", "secret")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects an inactive user", async () => {
    usersRepo.findByEmail.mockResolvedValue(
      await makeUser({ isActive: false }),
    );
    await expect(service.login("a@b.com", "secret")).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
