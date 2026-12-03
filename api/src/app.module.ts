import { Module } from "@nestjs/common";
import { PrismaModule } from "./prisma/prisma.module.js";
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { OrganizationModule } from "./organization/organization.module.js";

@Module({
  imports: [PrismaModule, AuthModule, UsersModule, OrganizationModule],
})
export class AppModule {}
