import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";
import { EmployeesContract } from "../contracts/employees.contract.js";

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
}
