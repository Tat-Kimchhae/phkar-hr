import { permissions, roleHasPermission, type PermissionKey } from '~/utils/permissions'
import { highestAuthRole } from '~/utils/authRoles'

export function permissionsFromRoles(roles: readonly string[]): PermissionKey[] {
  const role = highestAuthRole(roles)
  return role ? permissions.filter(permission => roleHasPermission(role, permission)) : []
}
