import { getRequestHeaders } from 'h3'
import * as data from '../data'
import { apiJwtMockAuth } from './apiJwtMockAuth'

export interface EmployeePhotoAuth {
  employeeId: string | null
  permissions: string[]
}

export async function employeePhotoAuth(event: Parameters<typeof getRequestHeaders>[0]): Promise<EmployeePhotoAuth | null> {
  const authorization = getRequestHeaders(event).authorization
  const match = authorization?.match(/^Bearer\s+(.+)$/i)
  if (!match) return null

  const tokenText = match[1]!
  if (tokenText.split('.').length === 3) {
    const secret = String(useRuntimeConfig(event).hrApiJwtSecret ?? '')
    if (!secret) return null
    const context = apiJwtMockAuth(tokenText, secret)
    return context
      ? { employeeId: context.employeeId, permissions: context.permissions }
      : null
  }

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(tokenText))
  const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  const tokenRecord = data.refreshTokens.find(item =>
    item.tokenHash === tokenHash
    && !item.revokedAt
    && Date.parse(item.expiresAt) > Date.now(),
  )
  const user = tokenRecord && data.users.find(item => item.id === tokenRecord.userId && item.isActive)
  if (!user) return null

  const roleIds = data.roleUsers.filter(item => item.userId === user.id).map(item => item.roleId)
  const permissionIds = data.permissionRoles.filter(item => roleIds.includes(item.roleId)).map(item => item.permissionId)
  const permissions = data.permissions.filter(item => permissionIds.includes(item.id)).map(item => item.name)
  return { employeeId: user.employeeId, permissions }
}
