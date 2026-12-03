import { ForbiddenException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { EmployeesContract } from "../employees/contracts/employees.contract.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { DataScopeService } from "./data-scope.service.js";
import { AllScopeStrategy } from "./strategies/all-scope.strategy.js";
import { SelfScopeStrategy } from "./strategies/self-scope.strategy.js";
import { TeamScopeStrategy } from "./strategies/team-scope.strategy.js";

describe("DataScopeService", () => {
  const usersRepo = {
    findScopeContextByUserId: jest.fn<(...args: any[]) => any>(),
  };
  const employeesRepo = {
    findDirectReportIds: jest.fn<(...args: any[]) => any>(),
  };
  let service: DataScopeService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new DataScopeService(
      usersRepo as unknown as UsersContract,
      new AllScopeStrategy(),
      new TeamScopeStrategy(employeesRepo as unknown as EmployeesContract),
      new SelfScopeStrategy(),
    );
    usersRepo.findScopeContextByUserId.mockResolvedValue({
      employeeId: 10n,
      companyId: 2n,
    });
    employeesRepo.findDirectReportIds.mockResolvedValue([11n, 12n]);
  });

  it.each([
    ["admin", ["admin"], { kind: "all", companyId: 2n }],
    ["hr", ["hr"], { kind: "all", companyId: 2n }],
    ["manager", ["manager"], { kind: "team", employeeIds: [10n, 11n, 12n] }],
    ["employee", ["employee"], { kind: "self", employeeIds: [10n] }],
    ["unknown role", ["auditor"], { kind: "self", employeeIds: [10n] }],
  ])("resolves %s scope", async (_label, roles, expected) => {
    await expect(service.resolve({ id: "5", roles })).resolves.toEqual(expected);
    expect(usersRepo.findScopeContextByUserId).toHaveBeenCalledWith(5n);
  });

  it("uses the widest role when multiple roles are present", async () => {
    await expect(
      service.resolve({ id: "5", roles: ["employee", "manager", "hr"] }),
    ).resolves.toEqual({ kind: "all", companyId: 2n });
  });

  it("includes the manager and direct reports, or just the manager without reports", async () => {
    employeesRepo.findDirectReportIds.mockResolvedValue([]);

    await expect(
      service.resolve({ id: "5", roles: ["manager"] }),
    ).resolves.toEqual({ kind: "team", employeeIds: [10n] });
  });

  it("forbids users without an employee context", async () => {
    usersRepo.findScopeContextByUserId.mockResolvedValue(null);

    await expect(
      service.resolve({ id: "5", roles: ["admin"] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(employeesRepo.findDirectReportIds).not.toHaveBeenCalled();
  });
});
