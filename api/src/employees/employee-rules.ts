import { ConflictException, NotFoundException } from "@nestjs/common";
import { EmployeeData, EmployeesContract } from "./contracts/employees.contract.js";

export async function assertRelations(
  repository: EmployeesContract,
  companyId: bigint,
  employee: EmployeeData,
  currentEmployeeId?: bigint,
): Promise<void> {
  if (!(await repository.branchBelongsToCompany(employee.branchId, companyId))) {
    throw new NotFoundException("Branch not found");
  }
  if (!(await repository.departmentBelongsToBranch(employee.departmentId, employee.branchId, companyId))) {
    throw new NotFoundException("Department not found in branch");
  }
  if (!(await repository.positionBelongsToDepartment(employee.positionId, employee.departmentId, companyId))) {
    throw new NotFoundException("Position not found in department");
  }
  if (employee.managerId === null) return;
  if (!(await repository.managerBelongsToCompany(employee.managerId, companyId))) {
    throw new NotFoundException("Manager not found");
  }
  if (employee.managerId === currentEmployeeId) {
    throw new ConflictException("An employee cannot manage themselves");
  }
  if (currentEmployeeId !== undefined) {
    const visited = new Set<bigint>();
    let managerId: bigint | null = employee.managerId;
    while (managerId !== null) {
      if (managerId === currentEmployeeId) {
        throw new ConflictException("Manager assignment would create a loop");
      }
      if (visited.has(managerId)) {
        throw new ConflictException("Manager chain contains a loop");
      }
      visited.add(managerId);
      managerId = await repository.findManagerId(managerId, companyId);
    }
  }
}

export function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002",
  );
}
