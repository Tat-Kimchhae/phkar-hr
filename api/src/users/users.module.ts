import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { RefreshTokensContract } from "../auth/contracts/refresh-tokens.contract.js";
import { RefreshTokensRepository } from "../auth/repositories/refresh-tokens.repository.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { PrismaUsersRepository } from "./repositories/users.repository.js";
import { UsersContract } from "./contracts/users.contract.js";
import { UsersController } from "./users.controller.js";
import { RolesGuard } from "./guards/roles.guard.js";
import { UsersService } from "./users.service.js";
import { DataScopeModule } from "../data-scope/data-scope.module.js";

@Module({
  imports: [JwtModule.register({}), DataScopeModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    JwtAuthGuard,
    RolesGuard,
    { provide: UsersContract, useClass: PrismaUsersRepository },
    { provide: RefreshTokensContract, useClass: RefreshTokensRepository },
  ],
})
export class UsersModule {}
