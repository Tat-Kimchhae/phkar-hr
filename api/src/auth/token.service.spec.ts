import { JwtService } from "@nestjs/jwt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { TokenService } from "./token.service.js";

describe("TokenService.signAccess", () => {
  const signAsync = jest.fn<(...args: any[]) => any>();
  let service: TokenService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new TokenService({ signAsync } as unknown as JwtService);
  });

  it("signs the user id and roles into the access token", async () => {
    signAsync.mockResolvedValue("access-token");

    await expect(service.signAccess(3n, ["admin", "hr"])).resolves.toBe(
      "access-token",
    );
    expect(signAsync).toHaveBeenCalledWith(
      { sub: "3", roles: ["admin", "hr"] },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" },
    );
  });
});
