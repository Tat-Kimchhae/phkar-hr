import { UnauthorizedException } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcrypt";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AuthService } from "./auth.service.js";
import { RefreshTokensContract } from "./contracts/refresh-tokens.contract.js";
import { TokenService } from "./token.service.js";
import { describe, it, expect, jest, beforeEach } from "@jest/globals";

describe("AuthService", () => {
  let service: AuthService;

  const fn = () => jest.fn<(...args: any[]) => any>();

  const usersRepo = {
    findByEmail: fn(),
    findById: fn(),
    findProfileById: fn(),
    findRolesByUserId: fn(),
    update: fn(),
  };
  const refreshRepo = {
    create: fn(),
    findByHash: fn(),
    revoke: fn(),
    revokeAllForUser: fn(),
  };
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
    mustChangePassword: false,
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
    usersRepo.findRolesByUserId.mockResolvedValue(["admin"]);
    tokens.generateRefresh.mockReturnValue("raw-refresh");
    tokens.hash.mockReturnValue("hashed");
    tokens.refreshExpiresAt.mockReturnValue(new Date());
    tokens.signAccess.mockResolvedValue("access");

    const result = await service.login("a@b.com", "secret");

    expect(result).toEqual({
      accessToken: "access",
      refreshToken: "raw-refresh",
      mustChangePassword: false,
    });
    expect(result).not.toHaveProperty("password");
    expect(refreshRepo.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 1n, tokenHash: "hashed" }));
    expect(tokens.signAccess).toHaveBeenCalledWith(1n, ["admin"], false);
    expect(usersRepo.update).toHaveBeenCalledWith(1n, {
      lastLoginAt: expect.any(Date),
    });
  });

  it("returns the user's forced password change status", async () => {
    usersRepo.findByEmail.mockResolvedValue(await makeUser({ mustChangePassword: true }));
    usersRepo.findRolesByUserId.mockResolvedValue([]);
    tokens.generateRefresh.mockReturnValue("raw-refresh");
    tokens.hash.mockReturnValue("hashed");
    tokens.refreshExpiresAt.mockReturnValue(new Date());
    tokens.signAccess.mockResolvedValue("access");

    await expect(service.login("a@b.com", "secret")).resolves.toMatchObject({
      mustChangePassword: true,
    });
    expect(tokens.signAccess).toHaveBeenCalledWith(1n, [], true);
  });

  it("rejects a wrong password", async () => {
    usersRepo.findByEmail.mockResolvedValue(await makeUser());
    await expect(service.login("a@b.com", "wrong")).rejects.toBeInstanceOf(UnauthorizedException);
    expect(refreshRepo.create).not.toHaveBeenCalled();
  });

  it("rejects an unknown email", async () => {
    usersRepo.findByEmail.mockResolvedValue(null);
    await expect(service.login("x@y.com", "secret")).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects an inactive user", async () => {
    usersRepo.findByEmail.mockResolvedValue(await makeUser({ isActive: false }));
    await expect(service.login("a@b.com", "secret")).rejects.toBeInstanceOf(UnauthorizedException);
  });

  describe("me", () => {
    it("returns a profile with English and Khmer employee names", async () => {
      usersRepo.findProfileById.mockResolvedValue({
        email: "a@b.com",
        employeeId: 2n,
        isActive: true,
        mustChangePassword: true,
        employee: {
          firstName: "Sokha",
          lastName: "Chan",
          firstNameKh: "សុខា",
          lastNameKh: "ចាន់",
        },
      });
      usersRepo.findRolesByUserId.mockResolvedValue(["hr"]);

      await expect(service.me(1n)).resolves.toEqual({
        id: "1",
        email: "a@b.com",
        employeeId: "2",
        name: "Sokha Chan",
        nameKh: "ចាន់ សុខា",
        roles: ["hr"],
        mustChangePassword: true,
      });
    });

    it("uses the email when there is no linked employee", async () => {
      usersRepo.findProfileById.mockResolvedValue({
        email: "a@b.com",
        employeeId: null,
        isActive: true,
        mustChangePassword: false,
        employee: null,
      });
      usersRepo.findRolesByUserId.mockResolvedValue(["admin"]);

      await expect(service.me(1n)).resolves.toEqual({
        id: "1",
        email: "a@b.com",
        employeeId: null,
        name: "a@b.com",
        nameKh: null,
        roles: ["admin"],
        mustChangePassword: false,
      });
    });

    it("rejects an inactive user", async () => {
      usersRepo.findProfileById.mockResolvedValue({
        email: "a@b.com",
        employeeId: null,
        isActive: false,
        mustChangePassword: false,
        employee: null,
      });

      await expect(service.me(1n)).rejects.toBeInstanceOf(UnauthorizedException);
      expect(usersRepo.findRolesByUserId).not.toHaveBeenCalled();
    });
  });

  describe("refresh", () => {
    const savedToken = (overrides = {}) => ({
      id: 2n,
      userId: 1n,
      tokenHash: "hashed",
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      ...overrides,
    });

    beforeEach(() => {
      tokens.hash.mockReturnValue("hashed");
      refreshRepo.findByHash.mockResolvedValue(savedToken());
      refreshRepo.revoke.mockResolvedValue(true);
      usersRepo.findById.mockResolvedValue({
        id: 1n,
        isActive: true,
        mustChangePassword: false,
      });
      usersRepo.findRolesByUserId.mockResolvedValue(["hr"]);
      refreshRepo.create.mockResolvedValue({});
      tokens.generateRefresh.mockReturnValue("new-refresh");
      tokens.refreshExpiresAt.mockReturnValue(new Date());
      tokens.signAccess.mockResolvedValue("new-access");
    });

    it("rotates a valid refresh token", async () => {
      await expect(service.refresh("old-refresh")).resolves.toEqual({
        accessToken: "new-access",
        refreshToken: "new-refresh",
      });
      expect(refreshRepo.findByHash).toHaveBeenCalledWith("hashed");
      expect(refreshRepo.revoke).toHaveBeenCalledWith(2n);
      expect(refreshRepo.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 1n, tokenHash: "hashed" }));
      expect(tokens.signAccess).toHaveBeenCalledWith(1n, ["hr"], false);
    });

    it("uses the current flag after it changes between login and refresh", async () => {
      usersRepo.findByEmail.mockResolvedValue(
        await makeUser({ mustChangePassword: false }),
      );
      usersRepo.findRolesByUserId.mockResolvedValue(["hr"]);

      await service.login("a@b.com", "secret");

      expect(tokens.signAccess).toHaveBeenLastCalledWith(1n, ["hr"], false);

      usersRepo.findById.mockResolvedValue({
        id: 1n,
        isActive: true,
        mustChangePassword: true,
      });

      await service.refresh("old-refresh");

      expect(tokens.signAccess).toHaveBeenLastCalledWith(1n, ["hr"], true);
    });

    it("rejects an expired refresh token", async () => {
      refreshRepo.findByHash.mockResolvedValue(savedToken({ expiresAt: new Date(Date.now() - 1) }));

      await expect(service.refresh("old-refresh")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revoke).not.toHaveBeenCalled();
      expect(refreshRepo.create).not.toHaveBeenCalled();
    });

    it("rejects a revoked refresh token", async () => {
      refreshRepo.findByHash.mockResolvedValue(savedToken({ revokedAt: new Date() }));

      await expect(service.refresh("revoked")).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it("rejects a missing refresh token", async () => {
      refreshRepo.findByHash.mockResolvedValue(null);

      await expect(service.refresh("unknown")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
    });

    it("revokes all user tokens when a revoked token is reused", async () => {
      refreshRepo.findByHash.mockResolvedValue(savedToken({ revokedAt: new Date() }));

      await expect(service.refresh("reused")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(1n);
      expect(refreshRepo.create).not.toHaveBeenCalled();
    });

    it("rejects a token when another request already rotated it", async () => {
      refreshRepo.revoke.mockResolvedValue(false);

      await expect(service.refresh("racing-refresh")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(1n);
      expect(refreshRepo.create).not.toHaveBeenCalled();
    });

    it("rejects and revokes all tokens when the user is inactive", async () => {
      usersRepo.findById.mockResolvedValue({ id: 1n, isActive: false });

      await expect(service.refresh("old-refresh")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(1n);
      expect(refreshRepo.revoke).not.toHaveBeenCalled();
    });
  });

  describe("logout", () => {
    it("revokes the authenticated user's refresh token", async () => {
      refreshRepo.findByHash.mockResolvedValue({
        id: 2n,
        userId: 1n,
        tokenHash: "hashed",
        expiresAt: new Date(Date.now() - 1),
        revokedAt: null,
      });

      await expect(service.logout(1n, "refresh")).resolves.toBeUndefined();
      expect(tokens.hash).toHaveBeenCalledWith("refresh");
      expect(refreshRepo.revoke).toHaveBeenCalledWith(2n);
    });

    it("rejects a token owned by another user", async () => {
      refreshRepo.findByHash.mockResolvedValue({
        id: 2n,
        userId: 9n,
        tokenHash: "hashed",
        expiresAt: new Date(),
        revokedAt: null,
      });

      await expect(service.logout(1n, "refresh")).rejects.toBeInstanceOf(UnauthorizedException);
      expect(refreshRepo.revoke).not.toHaveBeenCalled();
    });
  });

  describe("changePassword", () => {
    it("rejects an incorrect current password", async () => {
      usersRepo.findById.mockResolvedValue(await makeUser());

      await expect(service.changePassword(1n, "incorrect", "new-password")).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(usersRepo.update).not.toHaveBeenCalled();
      expect(refreshRepo.revokeAllForUser).not.toHaveBeenCalled();
    });

    it("updates the password, clears the forced-change flag, and revokes tokens", async () => {
      usersRepo.findById.mockResolvedValue(await makeUser());

      await expect(service.changePassword(1n, "secret", "new-password")).resolves.toBeUndefined();

      expect(usersRepo.update).toHaveBeenCalledWith(1n, expect.objectContaining({ mustChangePassword: false }));
      const updateData = usersRepo.update.mock.calls[0][1] as {
        password: string;
      };
      await expect(bcrypt.compare("new-password", updateData.password)).resolves.toBe(true);
      expect(refreshRepo.revokeAllForUser).toHaveBeenCalledWith(1n);
    });

    it("issues a token without the forced-change flag after a later login", async () => {
      usersRepo.findById.mockResolvedValue(await makeUser({ mustChangePassword: true }));
      usersRepo.findByEmail.mockResolvedValue(await makeUser({ mustChangePassword: false }));
      usersRepo.findRolesByUserId.mockResolvedValue(["admin"]);
      tokens.generateRefresh.mockReturnValue("raw-refresh");
      tokens.hash.mockReturnValue("hashed");
      tokens.refreshExpiresAt.mockReturnValue(new Date());
      tokens.signAccess.mockResolvedValue("access");

      await service.changePassword(1n, "secret", "new-password");
      await service.login("a@b.com", "secret");

      expect(tokens.signAccess).toHaveBeenCalledWith(1n, ["admin"], false);
    });
  });
});
