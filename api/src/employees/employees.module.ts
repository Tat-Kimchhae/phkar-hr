import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";
import { UsersModule } from "../users/users.module.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { EmployeesContract } from "./contracts/employees.contract.js";
import { EmployeesController } from "./employees.controller.js";
import { EmployeesService } from "./employees.service.js";
import { PrismaEmployeesRepository } from "./repositories/employees.repository.js";

@Module({
  imports: [JwtModule.register({}), DataScopeModule, UsersModule],
  controllers: [EmployeesController],
  providers: [
    EmployeesService,
    JwtAuthGuard,
    RolesGuard,
    { provide: EmployeesContract, useClass: PrismaEmployeesRepository },
  ],
  exports: [EmployeesContract],
})
export class EmployeesModule {}
