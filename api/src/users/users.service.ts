import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { RefreshTokensContract } from "../auth/contracts/refresh-tokens.contract.js";
import { UsersContract } from "./contracts/users.contract.js";

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepo: UsersContract,
    private readonly refreshRepo: RefreshTokensContract,
  ) {}

  async resetPassword(actorRoles: string[], userId: bigint, temporaryPassword: string) {
    const user = await this.usersRepo.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    const targetRoles = await this.usersRepo.findRolesByUserId(userId);
    if (targetRoles.includes("admin") && !actorRoles.includes("admin")) {
      throw new ForbiddenException();
    }

    const password = await bcrypt.hash(temporaryPassword, 12);
    await this.usersRepo.update(userId, {
      password,
      mustChangePassword: true,
    });
    await this.refreshRepo.revokeAllForUser(userId);
  }

  async replaceRoles(userId: bigint, roleNames: string[]) {
    const result = await this.usersRepo.replaceRoles(userId, [...new Set(roleNames)]);
    if (result === "user_not_found") {
      throw new NotFoundException("User not found");
    }
    if (result === "unknown_roles") {
      throw new BadRequestException("One or more role names are invalid");
    }
    if (result === "last_admin") {
      throw new ConflictException("Cannot remove the last admin");
    }
  }
}
