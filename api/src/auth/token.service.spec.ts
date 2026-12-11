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

  it("signs the user id, roles, and false mcp claim by default", async () => {
    signAsync.mockResolvedValue("access-token");

    await expect(service.signAccess(3n, ["admin", "hr"])).resolves.toBe(
      "access-token",
    );
    expect(signAsync).toHaveBeenCalledWith(
      { sub: "3", roles: ["admin", "hr"], mcp: false },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" },
    );
  });

  it("signs a true mcp claim when a password change is required", async () => {
    signAsync.mockResolvedValue("access-token");

    await service.signAccess(3n, ["admin"], true);

    expect(signAsync).toHaveBeenCalledWith(
      { sub: "3", roles: ["admin"], mcp: true },
      { secret: process.env.JWT_ACCESS_SECRET, expiresIn: "15m" },
    );
  });
});
