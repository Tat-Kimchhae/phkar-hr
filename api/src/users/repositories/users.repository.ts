import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../contracts/users.contract.js";
import {
  CreateUserData,
  UpdateUserData,
  UserRecord,
} from "../types/users.type.js";

@Injectable()
export class PrismaUsersRepository implements UsersContract {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: bigint): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  create(data: CreateUserData): Promise<UserRecord> {
    return this.prisma.user.create({ data });
  }

  update(id: bigint, data: UpdateUserData): Promise<UserRecord> {
    return this.prisma.user.update({ where: { id }, data });
  }

  async delete(id: bigint): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }
}
