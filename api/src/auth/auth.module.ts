import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { UsersModule } from "../users/users.module.js";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { RefreshTokensContract } from "./contracts/refresh-tokens.contract.js";
import { RefreshTokensRepository } from "./repositories/refresh-tokens.repository.js";
import { TokenService } from "./token.service.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { PrismaUsersRepository } from "../users/repositories/users.repository.js";

@Module({
  imports: [JwtModule.register({}), UsersModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    { provide: RefreshTokensContract, useClass: RefreshTokensRepository },
    { provide: UsersContract, useClass: PrismaUsersRepository },
  ],
  exports: [JwtModule],
})
export class AuthModule {}
