import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";
import { PrismaModule } from "../prisma/prisma.module.js";
import { UsersModule } from "../users/users.module.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { AttendanceCorrectionsContract } from "./contracts/attendance-corrections.contract.js";
import { AttendanceController } from "./attendance.controller.js";
import { AttendanceService } from "./attendance.service.js";
import { AttendanceCorrectionsController } from "./attendance-corrections.controller.js";
import { AttendanceCorrectionsService } from "./attendance-corrections.service.js";
import { PrismaAttendanceRepository } from "./repositories/attendance.repository.js";
import { PrismaAttendanceCorrectionsRepository } from "./repositories/attendance-corrections.repository.js";

@Module({
  imports: [JwtModule.register({}), PrismaModule, DataScopeModule, UsersModule],
  controllers: [AttendanceController, AttendanceCorrectionsController],
  providers: [
    JwtAuthGuard,
    RolesGuard,
    AttendanceService,
    AttendanceCorrectionsService,
    { provide: AttendanceContract, useClass: PrismaAttendanceRepository },
    {
      provide: AttendanceCorrectionsContract,
      useClass: PrismaAttendanceCorrectionsRepository,
    },
  ],
})
export class AttendanceModule {}
