import type { Employee, EmployeeStatus, Gender } from "../../../generated/prisma/client.js";

export interface EmployeeListQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  status?: EmployeeStatus;
  branchId?: bigint;
  departmentId?: bigint;
  search?: string;
  page: number;
  limit: number;
}

export interface EmployeeData {
  employeeNo: string;
  firstName: string;
  lastName: string;
  firstNameKh: string;
  lastNameKh: string;
  gender?: Gender;
  dob?: Date;
  phone?: string;
  email: string;
  hireDate: Date;
  branchId: bigint;
  departmentId: bigint;
  positionId: bigint;
  managerId: bigint | null;
}

export interface EmployeeUpdateData extends EmployeeData {}

export abstract class EmployeesContract {
  abstract findDirectReportIds(managerEmployeeId: bigint): Promise<bigint[]>;
  abstract list(query: EmployeeListQuery): Promise<{
    employees: Employee[];
    total: number;
  }>;
  abstract findById(id: bigint): Promise<Employee | null>;
  abstract branchBelongsToCompany(branchId: bigint, companyId: bigint): Promise<boolean>;
  abstract departmentBelongsToBranch(
    departmentId: bigint,
    branchId: bigint,
    companyId: bigint,
  ): Promise<boolean>;
  abstract positionBelongsToDepartment(
    positionId: bigint,
    departmentId: bigint,
    companyId: bigint,
  ): Promise<boolean>;
  abstract managerBelongsToCompany(managerId: bigint, companyId: bigint): Promise<boolean>;
  abstract findManagerId(employeeId: bigint, companyId: bigint): Promise<bigint | null>;
  abstract createWithAccount(
    employee: EmployeeData & { companyId: bigint },
    user: { email: string; password: string; isActive: true; mustChangePassword: true },
  ): Promise<Employee>;
  abstract updateEmployee(
    id: bigint,
    companyId: bigint,
    data: EmployeeUpdateData,
  ): Promise<Employee | null>;
  abstract terminate(
    id: bigint,
    companyId: bigint,
    terminationDate: Date,
    terminationReason: string,
  ): Promise<Employee | null>;
}
