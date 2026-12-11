export type AuthRole = 'admin' | 'hr' | 'manager' | 'employee'

export interface AuthenticatedUser {
  id: string
  employeeId: string | null
  name: string
  email: string
  role: string
}

export interface AuthSession {
  token: string
  refreshToken: string | null
  mustChangePassword: boolean
  user: AuthenticatedUser
  roles: string[]
  permissions: string[]
  employeeId: string | null
}
