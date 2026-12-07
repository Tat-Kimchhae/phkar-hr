import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { EmployeesContract } from "./contracts/employees.contract.js";
import { EmployeeDto } from "./dto/employee.dto.js";
import { EmployeeFilterDto } from "./dto/employee-filter.dto.js";
import { TerminateEmployeeDto } from "./dto/terminate-employee.dto.js";
import { EmployeesService } from "./employees.service.js";

describe("EmployeesService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const employees = {
    list: fn(), findById: fn(), branchBelongsToCompany: fn(),
    departmentBelongsToBranch: fn(), positionBelongsToDepartment: fn(),
    managerBelongsToCompany: fn(), findManagerId: fn(),
    createWithAccount: fn(), updateEmployee: fn(), terminate: fn(),
  };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["admin"] };
  const dto: EmployeeDto = {
    employeeNo: "E-1", firstName: "Ada", lastName: "Lovelace",
    firstNameKh: "AdaKh", lastNameKh: "LovelaceKh", email: "ada@example.com",
    hireDate: "2026-01-01", branchId: "2", departmentId: "3",
    positionId: "4", managerId: "5",
  };
  const employee = { id: 8n, companyId: 1n, employeeNo: "E-1" };
  let service: EmployeesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new EmployeesService(
      employees as unknown as EmployeesContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
    users.findScopeContextByUserId.mockResolvedValue({ companyId: 1n, employeeId: 9n });
    dataScope.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
    employees.branchBelongsToCompany.mockResolvedValue(true);
    employees.departmentBelongsToBranch.mockResolvedValue(true);
    employees.positionBelongsToDepartment.mockResolvedValue(true);
    employees.managerBelongsToCompany.mockResolvedValue(true);
    employees.createWithAccount.mockResolvedValue(employee);
  });

  it.each([
    ["all", { kind: "all", companyId: 1n }, { companyId: 1n }],
    ["team", { kind: "team", employeeIds: [4n, 5n] }, { companyId: 1n, employeeIds: [4n, 5n] }],
    ["self", { kind: "self", employeeIds: [9n] }, { companyId: 1n, employeeIds: [9n] }],
  ])("lists within %s scope", async (_name, scope, expected) => {
    dataScope.resolve.mockResolvedValue(scope);
    employees.list.mockResolvedValue({ employees: [], total: 0 });
    await service.list(actor, new EmployeeFilterDto());
    expect(employees.list).toHaveBeenCalledWith({ ...expected, page: 1, limit: 20 });
  });

  it("forbids detail outside the resolved scope", async () => {
    employees.findById.mockResolvedValue({ id: 8n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "self", employeeIds: [9n] });
    await expect(service.get(actor, 8n)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("returns not found for an employee in another company", async () => {
    employees.findById.mockResolvedValue({ id: 8n, companyId: 2n });
    await expect(service.get(actor, 8n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("creates the account through one repository operation and returns the password once", async () => {
    const result = await service.create(actor, dto);
    expect(employees.createWithAccount).toHaveBeenCalledTimes(1);
    expect(employees.createWithAccount).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 1n, branchId: 2n, managerId: 5n }),
      expect.objectContaining({
        email: dto.email, isActive: true, mustChangePassword: true,
      }),
    );
    const [, account] = employees.createWithAccount.mock.calls[0];
    expect(account.password).not.toBe(result.temporaryPassword);
    await expect(bcrypt.compare(result.temporaryPassword, account.password)).resolves.toBe(true);
    expect(result.id).toBe("8");
    expect(result.temporaryPassword).toHaveLength(12);
    expect(result).not.toHaveProperty("password");
  });

  it.each(["email", "employee number"])("maps duplicate %s to 409", async () => {
    employees.createWithAccount.mockRejectedValue({ code: "P2002" });
    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it.each([
    ["branch", "branchBelongsToCompany"],
    ["department", "departmentBelongsToBranch"],
    ["position", "positionBelongsToDepartment"],
    ["manager", "managerBelongsToCompany"],
  ] as const)("rejects a %s outside the company", async (_relation, check) => {
    employees[check].mockResolvedValue(false);
    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(NotFoundException);
    expect(employees.createWithAccount).not.toHaveBeenCalled();
  });

  it("rejects a manager chain that loops to the employee being updated", async () => {
    employees.findById.mockResolvedValue({ id: 8n, companyId: 1n });
    employees.findManagerId.mockImplementation(async (id: bigint) => id === 5n ? 8n : null);
    await expect(service.update(actor, 8n, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it("terminates through the repository with termination details", async () => {
    const termination: TerminateEmployeeDto = {
      terminationDate: "2026-02-01", terminationReason: "Resigned",
    };
    employees.terminate.mockResolvedValue({ ...employee, status: "TERMINATED" });
    await service.terminate(actor, 8n, termination);
    expect(employees.terminate).toHaveBeenCalledWith(
      8n, 1n, new Date(termination.terminationDate), termination.terminationReason,
    );
  });
});
