import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ROLES_KEY } from "../decorators/roles.decorator.js";
import { RolesGuard } from "./roles.guard.js";

describe("RolesGuard", () => {
  const getAllAndOverride = jest.fn<(...args: any[]) => any>();
  let guard: RolesGuard;

  beforeEach(() => {
    jest.resetAllMocks();
    guard = new RolesGuard({ getAllAndOverride } as unknown as Reflector);
    getAllAndOverride.mockReturnValue(["admin"]);
  });

  const contextFor = (roles: string[]) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user: { id: "1", roles } }) }),
    }) as unknown as ExecutionContext;

  it("allows a user with a required role", () => {
    expect(guard.canActivate(contextFor(["admin", "hr"]))).toBe(true);
    expect(getAllAndOverride).toHaveBeenCalledWith(ROLES_KEY, [
      undefined,
      undefined,
    ]);
  });

  it("rejects a user without a required role", () => {
    expect(() => guard.canActivate(contextFor(["hr"]))).toThrow(
      ForbiddenException,
    );
  });
});
