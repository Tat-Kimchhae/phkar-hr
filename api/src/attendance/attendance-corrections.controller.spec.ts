import { describe, expect, it } from "@jest/globals";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "../users/decorators/roles.decorator.js";
import { AttendanceCorrectionsController } from "./attendance-corrections.controller.js";

describe("AttendanceCorrectionsController", () => {
  const reflector = new Reflector();

  it("limits approval and rejection to admin, hr, and manager", () => {
    expect(reflector.get(ROLES_KEY, AttendanceCorrectionsController.prototype.approve))
      .toEqual(["admin", "hr", "manager"]);
    expect(reflector.get(ROLES_KEY, AttendanceCorrectionsController.prototype.reject))
      .toEqual(["admin", "hr", "manager"]);
  });

  it("allows any authenticated role to create and list corrections", () => {
    expect(reflector.get(ROLES_KEY, AttendanceCorrectionsController.prototype.create))
      .toBeUndefined();
    expect(reflector.get(ROLES_KEY, AttendanceCorrectionsController.prototype.list))
      .toBeUndefined();
    expect(reflector.get(ROLES_KEY, AttendanceCorrectionsController.prototype.mine))
      .toBeUndefined();
  });
});
