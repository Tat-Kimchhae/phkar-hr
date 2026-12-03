import { forwardRef, Module } from "@nestjs/common";
import { UsersModule } from "../users/users.module.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { EmployeesContract } from "../employees/contracts/employees.contract.js";
import { PrismaEmployeesRepository } from "../employees/repositories/employees.repository.js";
import { AllScopeStrategy } from "./strategies/all-scope.strategy.js";
import { SelfScopeStrategy } from "./strategies/self-scope.strategy.js";
import { TeamScopeStrategy } from "./strategies/team-scope.strategy.js";
import { DataScopeService } from "./data-scope.service.js";

@Module({
  imports: [forwardRef(() => UsersModule)],
  providers: [
    DataScopeService,
    AllScopeStrategy,
    TeamScopeStrategy,
    SelfScopeStrategy,
    { provide: EmployeesContract, useClass: PrismaEmployeesRepository },
  ],
  exports: [DataScopeService, EmployeesContract],
})
export class DataScopeModule {}
