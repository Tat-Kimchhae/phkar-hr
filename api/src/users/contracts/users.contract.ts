import {
  CreateUserData,
  UpdateUserData,
  UserRecord,
} from "../types/users.type.js";

export abstract class UsersContract {
  abstract findByEmail(email: string): Promise<UserRecord | null>;
  abstract findById(id: bigint): Promise<UserRecord | null>;
  abstract create(data: CreateUserData): Promise<UserRecord>;
  abstract update(id: bigint, data: UpdateUserData): Promise<UserRecord>;
  abstract delete(id: bigint): Promise<void>;
}
