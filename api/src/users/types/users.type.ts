export interface UserRecord {
  id: bigint;
  employeeId: bigint | null;
  email: string;
  password: string;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: Date | null;
}

export interface CreateUserData {
  email: string;
  password: string;
  employeeId?: bigint | null;
  isActive?: boolean;
}

export interface UpdateUserData {
  email?: string;
  password?: string;
  employeeId?: bigint | null;
  isActive?: boolean;
  mustChangePassword?: boolean;
  lastLoginAt?: Date;
}
