import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { UsersModule } from "../users/users.module.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { ReportsContract } from "./contracts/reports.contract.js";
import { ReportsController } from "./reports.controller.js";
import { ReportsService } from "./reports.service.js";
import { PrismaReportsRepository } from "./repositories/reports.repository.js";

@Module({
  imports: [JwtModule.register({}), PrismaModule, DataScopeModule, UsersModule],
  controllers: [ReportsController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    ReportsService,
    { provide: ReportsContract, useClass: PrismaReportsRepository },
  ],
})
export class ReportsModule {}
