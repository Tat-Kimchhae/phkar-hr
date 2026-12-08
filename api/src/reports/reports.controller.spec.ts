import { Reflector } from "@nestjs/core";
import { describe, expect, it } from "@jest/globals";
import { ROLES_KEY } from "../users/decorators/roles.decorator.js";
import { ReportsController } from "./reports.controller.js";

describe("ReportsController role metadata", () => {
  it("requires admin, HR, or manager for every report handler", () => {
    const reflector = new Reflector();
    for (const handler of [
      ReportsController.prototype.employees,
      ReportsController.prototype.leaveSummary,
      ReportsController.prototype.attendanceSummary,
    ]) {
      expect(reflector.get(ROLES_KEY, handler)).toEqual(["admin", "hr", "manager"]);
    }
  });
});
