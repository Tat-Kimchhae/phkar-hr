import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { UsersModule } from "../users/users.module.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { AttendanceController } from "./attendance.controller.js";
import { AttendanceService } from "./attendance.service.js";
import { PrismaAttendanceRepository } from "./repositories/attendance.repository.js";

@Module({
  imports: [JwtModule.register({}), PrismaModule, DataScopeModule, UsersModule],
  controllers: [AttendanceController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    AttendanceService,
    { provide: AttendanceContract, useClass: PrismaAttendanceRepository },
  ],
})
export class AttendanceModule {}
