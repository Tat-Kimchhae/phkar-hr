import { Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { createHash, randomBytes } from "crypto";

@Injectable()
export class TokenService {
  // Property name (Ttl = Time To Live, Ms = Milliseconds).
  private readonly refreshTtlMs = 7 * 24 * 60 * 60 * 1000;

  constructor(private readonly jwt: JwtService) {}

  signAccess(userId: bigint, roles: string[], mustChangePassword = false) {
    return this.jwt.signAsync(
      { sub: userId.toString(), roles, mcp: mustChangePassword },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" },
    );
  }

  generateRefresh() {
    return randomBytes(48).toString("base64url");
  }

  refreshExpiresAt() {
    return new Date(Date.now() + this.refreshTtlMs);
  }

  hash(token: string) {
    return createHash("sha256").update(token).digest("hex");
  }
}
