import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  ReplaceRolesResult,
  RoleRecord,
  UserListQuery,
  UserListRecord,
  UserProfileRecord,
  UserScopeContext,
  UsersContract,
} from "../contracts/users.contract.js";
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

  async findMany(query: UserListQuery): Promise<{
    users: UserListRecord[];
    total: number;
  }> {
    const where = query.search
      ? {
          OR: [
            { email: { contains: query.search, mode: "insensitive" as const } },
            {
              employee: {
                is: {
                  OR: [
                    { employeeNo: { contains: query.search, mode: "insensitive" as const } },
                    { firstName: { contains: query.search, mode: "insensitive" as const } },
                    { lastName: { contains: query.search, mode: "insensitive" as const } },
                  ],
                },
              },
            },
          ],
        }
      : {};
    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          employeeId: true,
          email: true,
          isActive: true,
          mustChangePassword: true,
          lastLoginAt: true,
          roleUsers: { select: { role: { select: { name: true } } } },
          employee: {
            select: {
              id: true,
              employeeNo: true,
              firstName: true,
              lastName: true,
              firstNameKh: true,
              lastNameKh: true,
            },
          },
        },
        orderBy: { email: "asc" },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      users: users.map(({ roleUsers, ...user }) => ({
        ...user,
        roles: roleUsers.map(({ role }) => role.name),
      })),
      total,
    };
  }

  findManyRoles(): Promise<RoleRecord[]> {
    return this.prisma.role.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
  }

  findProfileById(id: bigint): Promise<UserProfileRecord | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        email: true,
        employeeId: true,
        mustChangePassword: true,
        isActive: true,
        employee: {
          select: {
            firstName: true,
            lastName: true,
            firstNameKh: true,
            lastNameKh: true,
          },
        },
      },
    });
  }

  async findScopeContextByUserId(
    userId: bigint,
  ): Promise<UserScopeContext | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        employee: { select: { id: true, companyId: true } },
      },
    });
    if (!user?.employee) return null;
    return {
      employeeId: user.employee.id,
      companyId: user.employee.companyId,
    };
  }

  async findRolesByUserId(userId: bigint): Promise<string[]> {
    const roleUsers = await this.prisma.roleUser.findMany({
      where: { userId },
      select: { role: { select: { name: true } } },
    });
    return roleUsers.map(({ role }) => role.name);
  }

  replaceRoles(
    userId: bigint,
    roleNames: string[],
  ): Promise<ReplaceRolesResult> {
    return this.prisma.$transaction(async (transaction) => {
      const user = await transaction.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!user) return "user_not_found";

      const roles = await transaction.role.findMany({
        where: { name: { in: roleNames } },
        select: { id: true, name: true },
      });
      if (roles.length !== roleNames.length) return "unknown_roles";

      const hasAdminRole = await transaction.roleUser.findFirst({
        where: { userId, role: { name: "admin" } },
        select: { id: true },
      });
      if (hasAdminRole && !roleNames.includes("admin")) {
        const adminCount = await transaction.roleUser.count({
          where: { role: { name: "admin" } },
        });
        if (adminCount <= 1) return "last_admin";
      }

      await transaction.roleUser.deleteMany({ where: { userId } });
      if (roles.length) {
        await transaction.roleUser.createMany({
          data: roles.map(({ id: roleId }) => ({ userId, roleId })),
        });
      }
      return "replaced";
    });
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
