import { EmployeeData } from "./contracts/employees.contract.js";
import { EmployeeDto } from "./dto/employee.dto.js";

export function serialize<T>(value: T): T {
  if (typeof value === "bigint") return value.toString() as T;
  if (Array.isArray(value)) return value.map(serialize) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serialize(item)]),
    ) as T;
  }
  return value;
}

export function toEmployeeData(dto: EmployeeDto): EmployeeData {
  return {
    employeeNo: dto.employeeNo,
    firstName: dto.firstName,
    lastName: dto.lastName,
    firstNameKh: dto.firstNameKh,
    lastNameKh: dto.lastNameKh,
    ...(dto.gender === undefined ? {} : { gender: dto.gender }),
    ...(dto.dob === undefined ? {} : { dob: new Date(dto.dob) }),
    ...(dto.phone === undefined ? {} : { phone: dto.phone }),
    email: dto.email,
    hireDate: new Date(dto.hireDate),
    branchId: BigInt(dto.branchId),
    departmentId: BigInt(dto.departmentId),
    positionId: BigInt(dto.positionId),
    managerId: dto.managerId ? BigInt(dto.managerId) : null,
  };
}
