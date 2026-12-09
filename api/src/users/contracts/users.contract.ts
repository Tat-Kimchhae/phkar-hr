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

export abstract class UsersContract {
  abstract findByEmail(email: string): Promise<UserRecord | null>;
  abstract findById(id: bigint): Promise<UserRecord | null>;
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
