import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { UsersModule } from "../users/users.module.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { LeaveBalancesContract } from "./contracts/leave-balances.contract.js";
import { LeaveRequestsContract } from "./contracts/leave-requests.contract.js";
import { LeaveBalancesController } from "./balances/leave-balances.controller.js";
import { LeaveBalancesService } from "./balances/leave-balances.service.js";
import { LeaveRequestsController } from "./requests/leave-requests.controller.js";
import { LeaveRequestsService } from "./requests/leave-requests.service.js";
import { LeaveTypesController } from "./types/leave-types.controller.js";
import { LeaveTypesService } from "./types/leave-types.service.js";
import { PrismaLeaveBalancesRepository } from "./repositories/leave-balances.repository.js";
import { PrismaLeaveRequestsRepository } from "./repositories/leave-requests.repository.js";

@Module({
  imports: [JwtModule.register({}), PrismaModule, DataScopeModule, UsersModule],
  controllers: [LeaveTypesController, LeaveBalancesController, LeaveRequestsController],
  providers: [
    JwtAuthGuard, RolesGuard, LeaveTypesService, LeaveBalancesService, LeaveRequestsService,
    { provide: LeaveBalancesContract, useClass: PrismaLeaveBalancesRepository },
    { provide: LeaveRequestsContract, useClass: PrismaLeaveRequestsRepository },
  ],
})
export class LeaveModule {}
