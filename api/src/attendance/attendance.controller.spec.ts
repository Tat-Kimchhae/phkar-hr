import { describe, expect, it } from "@jest/globals";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "../users/decorators/roles.decorator.js";
import { AttendanceController } from "./attendance.controller.js";

describe("AttendanceController", () => {
  it("restricts absence marking to admin and hr roles", () => {
    const reflector = new Reflector();
    expect(reflector.get(ROLES_KEY, AttendanceController.prototype.markAbsent))
      .toEqual(["admin", "hr"]);
  });

  it("does not restrict list and mine by role metadata", () => {
    const reflector = new Reflector();
    expect(reflector.get(ROLES_KEY, AttendanceController.prototype.list)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, AttendanceController.prototype.mine)).toBeUndefined();
  });
});
