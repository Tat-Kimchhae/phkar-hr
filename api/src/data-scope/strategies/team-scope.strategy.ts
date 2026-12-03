import { Injectable } from "@nestjs/common";
import { EmployeesContract } from "../../employees/contracts/employees.contract.js";
import { DataScope } from "../data-scope.types.js";
import { ScopeContext, ScopeStrategy } from "./scope-strategy.js";

@Injectable()
export class TeamScopeStrategy implements ScopeStrategy {
  constructor(private readonly employeesRepo: EmployeesContract) {}

  async resolve(context: ScopeContext): Promise<DataScope> {
    const reportIds = await this.employeesRepo.findDirectReportIds(
      context.employeeId,
    );
    return {
      kind: "team",
      employeeIds: [...new Set([context.employeeId, ...reportIds])],
    };
  }
}
