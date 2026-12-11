import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { JwtAuthGuard } from "./jwt-auth.guard.js";
import { AllowMustChangePassword } from "../decorators/allow-must-change-password.decorator.js";

class AllowedPasswordChangeController {
  @AllowMustChangePassword()
  allowed() {}
}

describe("JwtAuthGuard", () => {
  const verifyAsync = jest.fn<(...args: any[]) => any>();
  const reflector = new Reflector();
  let guard: JwtAuthGuard;

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new JwtAuthGuard(
      { verifyAsync } as unknown as JwtService,
      reflector,
    );
  });

  const contextFor = (
    request: Record<string, any>,
    handler = () => undefined,
    controller = class {},
  ) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => controller,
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

  it("rejects an expired access token", async () => {
    verifyAsync.mockRejectedValue(new Error("jwt expired"));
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

  it("allows a token without the mcp claim", async () => {
    const request: Record<string, any> = {
      headers: { authorization: "Bearer token" },
    };
    verifyAsync.mockResolvedValue({ sub: "3", roles: ["admin"] });

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
  });

  it("rejects a token requiring a password change on a normal route", async () => {
    const request = { headers: { authorization: "Bearer token" } };
    verifyAsync.mockResolvedValue({ sub: "3", roles: ["admin"], mcp: true });

    const error = await guard.canActivate(contextFor(request)).catch((reason) => reason);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({ status: 403, message: "Password change required" });
  });

  it("allows a token requiring a password change on an allowed route", async () => {
    const request: Record<string, any> = {
      headers: { authorization: "Bearer token" },
    };
    verifyAsync.mockResolvedValue({ sub: "3", roles: ["admin"], mcp: true });
    const controller = new AllowedPasswordChangeController();

    await expect(
      guard.canActivate(
        contextFor(request, controller.allowed, AllowedPasswordChangeController),
      ),
    ).resolves.toBe(true);
    expect(request.user).toEqual({ id: "3", roles: ["admin"] });
  });
});
