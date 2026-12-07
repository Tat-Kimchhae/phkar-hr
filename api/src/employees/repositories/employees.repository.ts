import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Employee } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  EmployeeData,
  EmployeeListQuery,
  EmployeeUpdateData,
  EmployeesContract,
} from "../contracts/employees.contract.js";
import {
  branchBelongsToCompany,
  departmentBelongsToBranch,
  findManagerId,
  listEmployees,
  managerBelongsToCompany,
  positionBelongsToDepartment,
} from "../employee-repository-queries.js";

@Injectable()
export class PrismaEmployeesRepository implements EmployeesContract {
  constructor(private readonly prisma: PrismaService) {}

  async findDirectReportIds(managerEmployeeId: bigint): Promise<bigint[]> {
    const employees = await this.prisma.employee.findMany({
      where: { managerId: managerEmployeeId, status: "ACTIVE" },
      select: { id: true },
    });
    return employees.map(({ id }) => id);
  }

  list(query: EmployeeListQuery): Promise<{ employees: Employee[]; total: number }> {
    return listEmployees(this.prisma, query);
  }

  findById(id: bigint): Promise<Employee | null> {
    return this.prisma.employee.findUnique({ where: { id } });
  }

  branchBelongsToCompany(branchId: bigint, companyId: bigint): Promise<boolean> {
    return branchBelongsToCompany(this.prisma, branchId, companyId);
  }

  departmentBelongsToBranch(departmentId: bigint, branchId: bigint, companyId: bigint): Promise<boolean> {
    return departmentBelongsToBranch(this.prisma, departmentId, branchId, companyId);
  }

  positionBelongsToDepartment(positionId: bigint, departmentId: bigint, companyId: bigint): Promise<boolean> {
    return positionBelongsToDepartment(this.prisma, positionId, departmentId, companyId);
  }

  managerBelongsToCompany(managerId: bigint, companyId: bigint): Promise<boolean> {
    return managerBelongsToCompany(this.prisma, managerId, companyId);
  }

  findManagerId(employeeId: bigint, companyId: bigint): Promise<bigint | null> {
    return findManagerId(this.prisma, employeeId, companyId);
  }

  createWithAccount(employee: EmployeeData & { companyId: bigint }, user: {
    email: string;
    password: string;
    isActive: true;
    mustChangePassword: true;
  }): Promise<Employee> {
    return this.prisma.$transaction(async (transaction) => {
      const created = await transaction.employee.create({ data: { ...employee, status: "ACTIVE" } });
      const account = await transaction.user.create({
        data: { ...user, employeeId: created.id },
      });
      const role = await transaction.role.findUnique({ where: { name: "employee" } });
      if (!role) throw new NotFoundException('The "employee" role is not configured');
      await transaction.roleUser.create({ data: { userId: account.id, roleId: role.id } });
      return created;
    });
  }

  async updateEmployee(id: bigint, companyId: bigint, data: EmployeeUpdateData): Promise<Employee | null> {
    const result = await this.prisma.employee.updateMany({
      where: { id, companyId },
      data,
    });
    if (!result.count) return null;
    return this.prisma.employee.findUnique({ where: { id } });
  }

  async terminate(
    id: bigint,
    companyId: bigint,
    terminationDate: Date,
    terminationReason: string,
  ): Promise<Employee | null> {
    return this.prisma.$transaction(async (transaction) => {
      const employee = await transaction.employee.findFirst({
        where: { id, companyId },
        select: { id: true, user: { select: { id: true } } },
      });
      if (!employee) return null;
      if (employee.user) {
        const isAdmin = await transaction.roleUser.findFirst({
          where: { userId: employee.user.id, role: { name: "admin" } },
          select: { id: true },
        });
        if (isAdmin) {
          const otherActiveAdmins = await transaction.roleUser.count({
            where: {
              userId: { not: employee.user.id },
              role: { name: "admin" },
              user: {
                isActive: true,
                employee: { companyId },
              },
            },
          });
          if (!otherActiveAdmins) {
            throw new ConflictException("Cannot terminate the last admin");
          }
        }
      }
      const updated = await transaction.employee.update({
        where: { id },
        data: { status: "TERMINATED", terminationDate, terminationReason },
      });
      if (employee.user) {
        await transaction.user.update({
          where: { id: employee.user.id },
          data: { isActive: false },
        });
        await transaction.refreshToken.updateMany({
          where: { userId: employee.user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return updated;
    });
  }
}
