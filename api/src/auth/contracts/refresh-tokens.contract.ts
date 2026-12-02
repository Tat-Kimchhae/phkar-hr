import { RefreshTokenRecord } from "../types/refresh-token.types.js";

export abstract class RefreshTokensContract {
  abstract create(data: {
    userId: bigint;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;

  abstract findByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;

  abstract revoke(id: bigint): Promise<boolean>;

  abstract revokeAllForUser(userId: bigint): Promise<void>;
}
