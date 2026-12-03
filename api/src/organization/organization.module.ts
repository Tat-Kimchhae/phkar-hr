import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { PrismaUsersRepository } from "../users/repositories/users.repository.js";
import { BranchesController } from "./branches/branches.controller.js";
import { BranchesService } from "./branches/branches.service.js";
import { CompanyController } from "./company/company.controller.js";
import { CompanyService } from "./company/company.service.js";
import { DepartmentsController } from "./departments/departments.controller.js";
import { DepartmentsService } from "./departments/departments.service.js";
import { PositionsController } from "./positions/positions.controller.js";
import { PositionsService } from "./positions/positions.service.js";

@Module({
  imports: [JwtModule.register({}), PrismaModule],
  controllers: [
    CompanyController,
    BranchesController,
    DepartmentsController,
    PositionsController,
  ],
  providers: [
    CompanyService,
    BranchesService,
    DepartmentsService,
    PositionsService,
    JwtAuthGuard,
    RolesGuard,
    { provide: UsersContract, useClass: PrismaUsersRepository },
  ],
})
export class OrganizationModule {}
