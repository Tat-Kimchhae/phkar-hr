import { describe, expect, it } from "@jest/globals";
import { scopeIncludesEmployee } from "./data-scope.types.js";

describe("scopeIncludesEmployee", () => {
  it("includes every employee in an all scope", () => {
    expect(
      scopeIncludesEmployee({ kind: "all", companyId: 1n }, 999n),
    ).toBe(true);
  });

  it("checks employee ids for team and self scopes", () => {
    expect(
      scopeIncludesEmployee({ kind: "team", employeeIds: [1n, 2n] }, 2n),
    ).toBe(true);
    expect(
      scopeIncludesEmployee({ kind: "self", employeeIds: [1n] }, 2n),
    ).toBe(false);
  });
});
