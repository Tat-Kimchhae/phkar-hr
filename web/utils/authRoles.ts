import type { AuthRole } from '~/types/auth'

const rolePriority: readonly AuthRole[] = ['admin', 'hr', 'manager', 'employee']

export function highestAuthRole(roles: readonly string[]): AuthRole | null {
  const normalized = roles.map(role => role.trim().toLowerCase())
  return rolePriority.find(role => normalized.includes(role)) ?? null
}
