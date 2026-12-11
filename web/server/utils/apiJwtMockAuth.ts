import type { User } from '~/types'
import * as data from '../data'
import { highestAuthRole } from '~/utils/authRoles'
import { verifyApiJwt } from './apiTokenBridge'

export interface ApiJwtMockAuth {
  user: User
  role: string
  roles: string[]
  permissions: string[]
  employeeId: string | null
}

export function apiJwtMockAuth(token: string, secret: string): ApiJwtMockAuth | null {
  const payload = verifyApiJwt(token, secret)
  const requestedRole = payload && highestAuthRole(payload.roles)
  if (!requestedRole) return null

  for (const user of data.users) {
    if (!user.isActive) continue

    const roleIds = data.roleUsers.filter(link => link.userId === user.id).map(link => link.roleId)
    const roles = roleIds
      .map(id => data.roles.find(role => role.id === id)?.name)
      .filter((name): name is string => Boolean(name))
    if (!roles.some(role => role.toLowerCase() === requestedRole)) continue

    const permissionIds = data.permissionRoles
      .filter(link => roleIds.includes(link.roleId))
      .map(link => link.permissionId)
    const permissions = data.permissions
      .filter(permission => permissionIds.includes(permission.id))
      .map(permission => permission.name)
    return {
      user,
      role: requestedRole,
      roles,
      permissions,
      employeeId: user.employeeId,
    }
  }

  return null
}
