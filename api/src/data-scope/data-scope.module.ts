import { Module } from "@nestjs/common";
import { PrismaUsersRepository } from "../users/repositories/users.repository.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { EmployeesContract } from "../employees/contracts/employees.contract.js";
import { PrismaEmployeesRepository } from "../employees/repositories/employees.repository.js";
import { AllScopeStrategy } from "./strategies/all-scope.strategy.js";
import { SelfScopeStrategy } from "./strategies/self-scope.strategy.js";
import { TeamScopeStrategy } from "./strategies/team-scope.strategy.js";
import { DataScopeService } from "./data-scope.service.js";

@Module({
  providers: [
    DataScopeService,
    AllScopeStrategy,
    TeamScopeStrategy,
    SelfScopeStrategy,
    { provide: UsersContract, useClass: PrismaUsersRepository },
    { provide: EmployeesContract, useClass: PrismaEmployeesRepository },
  ],
  exports: [DataScopeService],
})
export class DataScopeModule {}
