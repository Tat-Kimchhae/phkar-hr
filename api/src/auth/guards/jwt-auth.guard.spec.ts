import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtAuthGuard } from "./jwt-auth.guard.js";

describe("JwtAuthGuard", () => {
  const verifyAsync = jest.fn<(...args: any[]) => any>();
  let guard: JwtAuthGuard;

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new JwtAuthGuard({ verifyAsync } as unknown as JwtService);
  });

  const contextFor = (request: Record<string, any>) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;

  it("sets the authenticated user id and roles from the token", async () => {
    const request: Record<string, any> = {
      headers: { authorization: "Bearer token" },
    };
    verifyAsync.mockResolvedValue({ sub: "3", roles: ["admin"] });

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: "3", roles: ["admin"] });
  });

  it("rejects an invalid access token", async () => {
    verifyAsync.mockRejectedValue(new Error("invalid token"));
    const request = { headers: { authorization: "Bearer token" } };

    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a token without the roles claim", async () => {
    verifyAsync.mockResolvedValue({ sub: "3" });
    const request = { headers: { authorization: "Bearer token" } };

    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
