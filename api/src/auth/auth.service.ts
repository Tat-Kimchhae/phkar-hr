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
    return this.issueTokens(user.id);
  }

  private async issueTokens(userId: bigint) {
    const refreshToken = this.tokens.generateRefresh();
    await this.refreshRepo.create({
      userId,
      tokenHash: this.tokens.hash(refreshToken),
      expiresAt: this.tokens.refreshExpiresAt(),
    });
    const accessToken = await this.tokens.signAccess(userId);
    return { accessToken, refreshToken };
  }
}
