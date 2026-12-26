import {
  CreateUserData,
  UpdateUserData,
  UserRecord,
} from "../types/users.type.js";

export type ReplaceRolesResult =
  | "replaced"
  | "user_not_found"
  | "unknown_roles"
  | "last_admin";

export interface UserScopeContext {
  employeeId: bigint;
  companyId: bigint;
}

export interface UserProfileRecord {
  email: string;
  employeeId: bigint | null;
  mustChangePassword: boolean;
  isActive: boolean;
  employee: {
    firstName: string;
    lastName: string;
    firstNameKh: string;
    lastNameKh: string;
  } | null;
}

export interface UserListQuery {
  page: number;
  limit: number;
  search?: string;
}

export interface UserListRecord {
  id: bigint;
  employeeId: bigint | null;
  email: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: Date | null;
  roles: string[];
  employee: {
    id: bigint;
    employeeNo: string;
    firstName: string;
    lastName: string;
    firstNameKh: string;
    lastNameKh: string;
  } | null;
}

export interface RoleRecord {
  id: bigint;
  name: string;
}

export abstract class UsersContract {
  abstract findByEmail(email: string): Promise<UserRecord | null>;
  abstract findById(id: bigint): Promise<UserRecord | null>;
  abstract findMany(query: UserListQuery): Promise<{
    users: UserListRecord[];
    total: number;
  }>;
  abstract findManyRoles(): Promise<RoleRecord[]>;
  abstract findProfileById(id: bigint): Promise<UserProfileRecord | null>;
  abstract findScopeContextByUserId(
    userId: bigint,
  ): Promise<UserScopeContext | null>;
  abstract findRolesByUserId(userId: bigint): Promise<string[]>;
  abstract replaceRoles(
    userId: bigint,
    roleNames: string[],
  ): Promise<ReplaceRolesResult>;
  abstract create(data: CreateUserData): Promise<UserRecord>;
  abstract update(id: bigint, data: UpdateUserData): Promise<UserRecord>;
  abstract delete(id: bigint): Promise<void>;
}
