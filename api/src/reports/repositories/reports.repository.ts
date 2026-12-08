import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  AttendanceReportQuery,
  AttendanceReportRecord,
  EmployeeReportQuery,
  EmployeeReportRecord,
  LeaveBalanceReportQuery,
  LeaveBalanceReportRecord,
  ReportsContract,
} from "../contracts/reports.contract.js";

@Injectable()
export class PrismaReportsRepository extends ReportsContract {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  findEmployees(query: EmployeeReportQuery): Promise<EmployeeReportRecord[]> {
    return this.prisma.employee.findMany({
      where: {
        companyId: query.companyId,
        ...(query.employeeIds !== undefined ? { id: { in: query.employeeIds } } : {}),
        ...(query.branchId !== undefined ? { branchId: query.branchId } : {}),
        ...(query.departmentId !== undefined ? { departmentId: query.departmentId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      select: {
        employeeNo: true,
        firstName: true,
        lastName: true,
        firstNameKh: true,
        lastNameKh: true,
        branch: { select: { name: true } },
        department: { select: { name: true } },
        position: { select: { title: true } },
        hireDate: true,
        status: true,
        phone: true,
        email: true,
      },
      orderBy: { employeeNo: "asc" },
    }).then((employees) => employees.map((employee) => ({
      employeeNo: employee.employeeNo,
      firstName: employee.firstName,
      lastName: employee.lastName,
      firstNameKh: employee.firstNameKh,
      lastNameKh: employee.lastNameKh,
      branch: employee.branch.name,
      department: employee.department.name,
      position: employee.position.title,
      hireDate: employee.hireDate,
      status: employee.status,
      phone: employee.phone,
      email: employee.email,
    })));
  }

  async findLeaveBalances(query: LeaveBalanceReportQuery): Promise<LeaveBalanceReportRecord[]> {
    const employeeWhere: Prisma.EmployeeWhereInput = {
      companyId: query.companyId,
      ...(query.employeeIds !== undefined ? { id: { in: query.employeeIds } } : {}),
      ...(query.branchId !== undefined ? { branchId: query.branchId } : {}),
      ...(query.departmentId !== undefined ? { departmentId: query.departmentId } : {}),
    };
    const typeWhere = {
      companyId: query.companyId,
      ...(query.leaveTypeId !== undefined ? { id: query.leaveTypeId } : {}),
    };
    const yearStart = new Date(Date.UTC(query.year, 0, 1));
    const nextYearStart = new Date(Date.UTC(query.year + 1, 0, 1));
    const [balances, pending] = await Promise.all([
      this.prisma.leaveBalance.findMany({
        where: {
          year: query.year,
          employee: employeeWhere,
          leaveType: typeWhere,
        },
        select: {
          entitled: true,
          used: true,
          employee: {
            select: {
              id: true,
              employeeNo: true,
              firstName: true,
              lastName: true,
              firstNameKh: true,
              lastNameKh: true,
              department: { select: { name: true } },
            },
          },
          leaveType: { select: { id: true, name: true } },
        },
        orderBy: { employee: { employeeNo: "asc" } },
      }),
      this.prisma.leaveRequest.groupBy({
        by: ["employeeId", "leaveTypeId"],
        where: {
          status: "PENDING",
          startDate: { gte: yearStart, lt: nextYearStart },
          employee: employeeWhere,
          leaveType: typeWhere,
        },
        _sum: { days: true },
      }),
    ]);
    const pendingByBalance = new Map(
      pending.map((row) => [`${row.employeeId}:${row.leaveTypeId}`, Number(row._sum.days ?? 0)]),
    );
    return balances.map((balance) => ({
      employeeNo: balance.employee.employeeNo,
      firstName: balance.employee.firstName,
      lastName: balance.employee.lastName,
      firstNameKh: balance.employee.firstNameKh,
      lastNameKh: balance.employee.lastNameKh,
      department: balance.employee.department.name,
      leaveType: balance.leaveType.name,
      entitled: Number(balance.entitled),
      used: Number(balance.used),
      pending: pendingByBalance.get(
        `${balance.employee.id}:${balance.leaveType.id}`,
      ) ?? 0,
    }));
  }

  async countAttendanceByStatus(query: AttendanceReportQuery): Promise<AttendanceReportRecord[]> {
    const employeeWhere: Prisma.EmployeeWhereInput = {
      companyId: query.companyId,
      ...(query.employeeIds !== undefined ? { id: { in: query.employeeIds } } : {}),
      ...(query.branchId !== undefined ? { branchId: query.branchId } : {}),
      ...(query.departmentId !== undefined ? { departmentId: query.departmentId } : {}),
    };
    const groups = await this.prisma.attendanceLog.groupBy({
      by: ["employeeId", "status"],
      where: {
        workDate: { gte: query.from, lte: query.to },
        employee: employeeWhere,
        ...(query.employeeId !== undefined ? { employeeId: query.employeeId } : {}),
      },
      _count: { _all: true },
    });
    if (groups.length === 0) return [];

    const employeeIds = [...new Set(groups.map((group) => group.employeeId))];
    const employees = await this.prisma.employee.findMany({
      where: { companyId: query.companyId, id: { in: employeeIds } },
      select: {
        id: true,
        employeeNo: true,
        firstName: true,
        lastName: true,
        firstNameKh: true,
        lastNameKh: true,
        department: { select: { name: true } },
      },
      orderBy: { employeeNo: "asc" },
    });
    const countsByEmployee = new Map<bigint, Record<string, number>>();
    for (const group of groups) {
      const counts = countsByEmployee.get(group.employeeId) ?? {};
      counts[group.status] = group._count._all;
      countsByEmployee.set(group.employeeId, counts);
    }

    return employees.map((employee) => {
      const counts = countsByEmployee.get(employee.id) ?? {};
      return {
        employeeNo: employee.employeeNo,
        firstName: employee.firstName,
        lastName: employee.lastName,
        firstNameKh: employee.firstNameKh,
        lastNameKh: employee.lastNameKh,
        department: employee.department.name,
        present: counts.PRESENT ?? 0,
        late: counts.LATE ?? 0,
        absent: counts.ABSENT ?? 0,
        onLeave: counts.ON_LEAVE ?? 0,
        corrected: counts.CORRECTED ?? 0,
      };
    });
  }
}
