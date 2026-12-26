import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  Injectable,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";
import type { AddressInfo } from "node:net";
import { LeaveRequestsController } from "../../leave/requests/leave-requests.controller.js";
import { ROLES_KEY, Roles } from "../decorators/roles.decorator.js";
import { RolesGuard } from "./roles.guard.js";
import { UsersController } from "../users.controller.js";
import { RolesController } from "../roles.controller.js";

@Injectable()
class FakeAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: { "x-test-roles"?: string };
      user?: { id: string; roles: string[] };
    }>();
    const roles = request.headers["x-test-roles"];
    if (roles === undefined) throw new UnauthorizedException();
    request.user = { id: "1", roles: roles.split(",") };
    return true;
  }
}

@Controller("t")
@UseGuards(FakeAuthGuard, RolesGuard)
class RoleAccessTestController {
  @Get("admin-only")
  @Roles("admin")
  adminOnly() {
    return "ok";
  }

  @Get("admin-hr")
  @Roles("admin", "hr")
  adminHr() {
    return "ok";
  }

  @Get("admin-hr-manager")
  @Roles("admin", "hr", "manager")
  adminHrManager() {
    return "ok";
  }

  @Get("any-authenticated")
  anyAuthenticated() {
    return "ok";
  }
}

describe("role access", () => {
  let app: INestApplication | undefined;
  let baseUrl: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RoleAccessTestController],
      providers: [FakeAuthGuard, RolesGuard],
    }).compile();
    app = module.createNestApplication();
    await app.listen(0);
    const address = app.getHttpServer().address();
    if (!address || typeof address === "string") {
      throw new Error("Could not determine the test server port");
    }
    baseUrl = `http://127.0.0.1:${(address as AddressInfo).port}`;
  });

  afterAll(async () => {
    await app?.close();
  });

  const get = (path: string, roles?: string) =>
    fetch(`${baseUrl}${path}`, {
      headers: roles === undefined ? {} : { "x-test-roles": roles },
    });

  it("enforces the role matrix for each single role", async () => {
    const matrix = [
      ["/t/admin-only", { admin: 200, hr: 403, manager: 403, employee: 403 }],
      ["/t/admin-hr", { admin: 200, hr: 200, manager: 403, employee: 403 }],
      ["/t/admin-hr-manager", { admin: 200, hr: 200, manager: 200, employee: 403 }],
      ["/t/any-authenticated", { admin: 200, hr: 200, manager: 200, employee: 200 }],
    ] as const;

    for (const [path, expectedStatuses] of matrix) {
      for (const [role, status] of Object.entries(expectedStatuses)) {
        expect((await get(path, role)).status).toBe(status);
      }
    }
  });

  it("requires authentication on every route", async () => {
    for (const path of [
      "/t/admin-only",
      "/t/admin-hr",
      "/t/admin-hr-manager",
      "/t/any-authenticated",
    ]) {
      expect((await get(path)).status).toBe(401);
    }
  });

  it("allows a user with any one of multiple required roles", async () => {
    expect((await get("/t/admin-hr-manager", "employee,manager")).status).toBe(200);
  });
});

describe("role metadata on real controllers", () => {
  const reflector = new Reflector();

  it("exposes the configured leave and user roles", () => {
    expect(reflector.get(ROLES_KEY, LeaveRequestsController.prototype.approve))
      .toEqual(["admin", "hr", "manager"]);
    expect(reflector.get(ROLES_KEY, LeaveRequestsController.prototype.reject))
      .toEqual(["admin", "hr", "manager"]);
    expect(reflector.get(ROLES_KEY, LeaveRequestsController.prototype.cancel)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, LeaveRequestsController.prototype.create)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, UsersController.prototype.replaceRoles)).toEqual(["admin"]);
    expect(reflector.get(ROLES_KEY, UsersController.prototype.list)).toEqual(["admin"]);
    expect(reflector.get(ROLES_KEY, RolesController.prototype.list)).toEqual(["admin"]);
    expect(reflector.get(ROLES_KEY, UsersController.prototype.resetPassword))
      .toEqual(["admin", "hr"]);
  });
});
