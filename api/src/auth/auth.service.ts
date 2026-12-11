import { Injectable, UnauthorizedException } from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { UsersContract } from "../users/contracts/users.contract.js";
import { RefreshTokensContract } from "./contracts/refresh-tokens.contract.js";
import { TokenService } from "./token.service.js";

@Injectable()
export class AuthService {
  constructor(
    private readonly usersRepo: UsersContract,
    private readonly refreshRepo: RefreshTokensContract,
    private readonly tokens: TokenService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.usersRepo.findByEmail(email);
    const valid = user && user.isActive && (await bcrypt.compare(password, user.password));
    if (!user || !valid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    await this.usersRepo.update(user.id, { lastLoginAt: new Date() });
    const roles = await this.usersRepo.findRolesByUserId(user.id);
    return {
      ...(await this.issueTokens(user.id, roles, user.mustChangePassword)),
      mustChangePassword: user.mustChangePassword,
    };
  }

  async me(userId: bigint) {
    const user = await this.usersRepo.findProfileById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const roles = await this.usersRepo.findRolesByUserId(userId);
    return {
      id: userId.toString(),
      email: user.email,
      employeeId: user.employeeId?.toString() ?? null,
      name: user.employee
        ? `${user.employee.firstName} ${user.employee.lastName}`
        : user.email,
      nameKh:
        user.employee?.lastNameKh && user.employee.firstNameKh
          ? `${user.employee.lastNameKh} ${user.employee.firstNameKh}`
          : null,
      roles,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async refresh(refreshToken: string) {
    const storedToken = await this.refreshRepo.findByHash(this.tokens.hash(refreshToken));
    if (!storedToken) throw new UnauthorizedException("Invalid refresh token");
    if (storedToken.revokedAt) {
      await this.refreshRepo.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException("Invalid refresh token");
    }
    if (storedToken.expiresAt <= new Date()) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const user = await this.usersRepo.findById(storedToken.userId);
    if (!user || !user.isActive) {
      await this.refreshRepo.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException("Invalid refresh token");
    }

    const revoked = await this.refreshRepo.revoke(storedToken.id);
    if (!revoked) {
      await this.refreshRepo.revokeAllForUser(storedToken.userId);
      throw new UnauthorizedException("Invalid refresh token");
    }
    const roles = await this.usersRepo.findRolesByUserId(storedToken.userId);
    return this.issueTokens(storedToken.userId, roles, user.mustChangePassword);
  }

  async logout(userId: bigint, refreshToken: string) {
    const storedToken = await this.refreshRepo.findByHash(this.tokens.hash(refreshToken));
    if (!storedToken || storedToken.userId !== userId) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    await this.refreshRepo.revoke(storedToken.id);
  }

  async changePassword(userId: bigint, currentPassword: string, newPassword: string) {
    const user = await this.usersRepo.findById(userId);
    if (!user || !user.isActive || !(await bcrypt.compare(currentPassword, user.password))) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const password = await bcrypt.hash(newPassword, 12);
    await this.usersRepo.update(userId, {
      password,
      mustChangePassword: false,
    });
    await this.refreshRepo.revokeAllForUser(userId);
  }

  private async issueTokens(
    userId: bigint,
    roles: string[],
    mustChangePassword: boolean,
  ) {
    const refreshToken = this.tokens.generateRefresh();
    await this.refreshRepo.create({
      userId,
      tokenHash: this.tokens.hash(refreshToken),
      expiresAt: this.tokens.refreshExpiresAt(),
    });
    const accessToken = await this.tokens.signAccess(
      userId,
      roles,
      mustChangePassword,
    );
    return { accessToken, refreshToken };
  }
}
