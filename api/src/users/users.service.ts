import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { RefreshTokensContract } from "../auth/contracts/refresh-tokens.contract.js";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { scopeIncludesEmployee } from "../data-scope/data-scope.types.js";
import { UsersContract } from "./contracts/users.contract.js";
import { UserFilterDto } from "./dto/user-filter.dto.js";
import { JwtUser } from "../common/types/jwt.types.js";

@Injectable()
export class UsersService {
  constructor(
    private readonly usersRepo: UsersContract,
    private readonly refreshRepo: RefreshTokensContract,
    private readonly dataScopeService: DataScopeService,
  ) {}

  async list(filter: UserFilterDto) {
    const result = await this.usersRepo.findMany({
      page: filter.page,
      limit: filter.limit,
      ...(filter.search?.trim() ? { search: filter.search.trim() } : {}),
    });

    return {
      items: result.users.map((user) => ({
        ...user,
        id: user.id.toString(),
        employeeId: user.employeeId?.toString() ?? null,
        employee: user.employee
          ? { ...user.employee, id: user.employee.id.toString() }
          : null,
      })),
      total: result.total,
      page: filter.page,
      limit: filter.limit,
    };
  }

  async listRoles() {
    const roles = await this.usersRepo.findManyRoles();
    return roles.map((role) => ({ ...role, id: role.id.toString() }));
  }

  async resetPassword(actor: JwtUser, userId: bigint, temporaryPassword: string) {
    const user = await this.usersRepo.findById(userId);
    if (!user) throw new NotFoundException("User not found");

    const scope = await this.dataScopeService.resolve(actor);
    const targetContext = await this.usersRepo.findScopeContextByUserId(userId);
    const isInScope =
      targetContext &&
      (scope.kind === "all"
        ? targetContext.companyId === scope.companyId
        : scopeIncludesEmployee(scope, targetContext.employeeId));
    if (!isInScope) throw new ForbiddenException();

    const targetRoles = await this.usersRepo.findRolesByUserId(userId);
    if (targetRoles.includes("admin") && !actor.roles.includes("admin")) {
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
    await this.refreshRepo.revokeAllForUser(userId);
  }
}
