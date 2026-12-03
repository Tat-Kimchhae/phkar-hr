import { Employee } from "../../generated/prisma/client.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { EmployeeListQuery } from "./contracts/employees.contract.js";

export async function listEmployees(
  prisma: PrismaService,
  query: EmployeeListQuery,
): Promise<{ employees: Employee[]; total: number }> {
  const where = {
    companyId: query.companyId,
    ...(query.employeeIds === undefined ? {} : { id: { in: query.employeeIds } }),
    ...(query.status === undefined ? {} : { status: query.status }),
    ...(query.branchId === undefined ? {} : { branchId: query.branchId }),
    ...(query.departmentId === undefined ? {} : { departmentId: query.departmentId }),
    ...(query.search
      ? {
          OR: [
            { firstName: { contains: query.search, mode: "insensitive" as const } },
            { lastName: { contains: query.search, mode: "insensitive" as const } },
            { firstNameKh: { contains: query.search, mode: "insensitive" as const } },
            { lastNameKh: { contains: query.search, mode: "insensitive" as const } },
            { employeeNo: { contains: query.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [employees, total] = await Promise.all([
    prisma.employee.findMany({
      where,
      orderBy: { id: "asc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.employee.count({ where }),
  ]);
  return { employees, total };
}

export async function branchBelongsToCompany(
  prisma: PrismaService,
  branchId: bigint,
  companyId: bigint,
): Promise<boolean> {
  return Boolean(await prisma.branch.findFirst({
    where: { id: branchId, companyId },
    select: { id: true },
  }));
}

export async function departmentBelongsToBranch(
  prisma: PrismaService,
  departmentId: bigint,
  branchId: bigint,
  companyId: bigint,
): Promise<boolean> {
  return Boolean(await prisma.department.findFirst({
    where: { id: departmentId, branchId, branch: { companyId } },
    select: { id: true },
  }));
}

export async function positionBelongsToDepartment(
  prisma: PrismaService,
  positionId: bigint,
  departmentId: bigint,
  companyId: bigint,
): Promise<boolean> {
  return Boolean(await prisma.position.findFirst({
    where: { id: positionId, departmentId, department: { branch: { companyId } } },
    select: { id: true },
  }));
}

export async function managerBelongsToCompany(
  prisma: PrismaService,
  managerId: bigint,
  companyId: bigint,
): Promise<boolean> {
  return Boolean(await prisma.employee.findFirst({
    where: { id: managerId, companyId },
    select: { id: true },
  }));
}

export async function findManagerId(
  prisma: PrismaService,
  employeeId: bigint,
  companyId: bigint,
): Promise<bigint | null> {
  const employee = await prisma.employee.findFirst({
    where: { id: employeeId, companyId },
    select: { managerId: true },
  });
  return employee?.managerId ?? null;
}
