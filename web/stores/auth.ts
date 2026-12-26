import { defineStore } from 'pinia'
import type { AuthSession, AuthenticatedUser } from '~/types/auth'
import { permissionsFromRoles } from '~/utils/authPermissions'
import { highestAuthRole } from '~/utils/authRoles'
import { resolveHrApi } from '~/utils/apiRoutes'

interface DemoAccount {
  name: string
  email: string
  role: string
}

interface AuthApiProfile {
  id: string
  email: string
  employeeId: string | null
  name: string
  nameKh: string | null
  roles: string[]
  mustChangePassword: boolean
}

interface AuthApiTokens {
  accessToken: string
  refreshToken: string
}

const SESSION_STORAGE_KEY = 'phkar-hr-demo-session'
let refreshInFlight: Promise<boolean> | null = null

export const demoAccounts: readonly DemoAccount[] = [
  { name: 'Sokha Chan', email: 'admin@phkarhr.local', role: 'admin' },
  { name: 'Dara Sok', email: 'hr@phkarhr.local', role: 'hr' },
  { name: 'Sophea Lim', email: 'manager@phkarhr.local', role: 'manager' },
  { name: 'Vanna Chea', email: 'manager2@phkarhr.local', role: 'manager' },
  { name: 'Bopha Khim', email: 'employee@phkarhr.local', role: 'employee' },
  { name: 'Rithy Mao', email: 'employee2@phkarhr.local', role: 'employee' },
  { name: 'Sreyneang Heng', email: 'employee3@phkarhr.local', role: 'employee' },
]

export function homeFor(role: string): string {
  return role.toLowerCase() === 'employee' ? '/me' : '/dashboard'
}

function authApiConfig() {
  const config = useRuntimeConfig()
  const api = resolveHrApi(
    'auth',
    String(config.public.hrApiModules ?? ''),
    String(config.public.hrApiBase ?? ''),
  )
  return {
    ...api,
    mockBase: String(config.public.apiBase ?? '').replace(/\/$/, ''),
  }
}

function isUnauthorized(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && (('statusCode' in error && error.statusCode === 401)
      || ('status' in error && error.status === 401))
}

function realAuthSession(
  profile: AuthApiProfile,
  token: string,
  refreshToken: string | null,
): AuthSession {
  const role = highestAuthRole(profile.roles)
  if (!role) throw new Error('Authenticated user has no supported role.')

  return {
    token,
    refreshToken,
    mustChangePassword: profile.mustChangePassword,
    user: {
      id: profile.id,
      employeeId: profile.employeeId,
      name: profile.name,
      email: profile.email,
      role,
    },
    roles: profile.roles,
    permissions: permissionsFromRoles(profile.roles),
    employeeId: profile.employeeId,
  }
}

function restoreSession(): AuthSession | null {
  if (!import.meta.client) return null

  const serialized = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!serialized) return null

  try {
    const value: unknown = JSON.parse(serialized)
    if (
      typeof value === 'object'
      && value !== null
      && 'token' in value && typeof value.token === 'string'
      && 'user' in value && typeof value.user === 'object' && value.user !== null
      && 'roles' in value && Array.isArray(value.roles) && value.roles.every(role => typeof role === 'string')
      && 'permissions' in value && Array.isArray(value.permissions) && value.permissions.every(permission => typeof permission === 'string')
      && 'employeeId' in value && (typeof value.employeeId === 'string' || value.employeeId === null)
    ) {
      const user = value.user
      if (
        'id' in user && typeof user.id === 'string'
        && 'employeeId' in user && (typeof user.employeeId === 'string' || user.employeeId === null)
        && 'name' in user && typeof user.name === 'string'
        && 'email' in user && typeof user.email === 'string'
        && 'role' in user && typeof user.role === 'string'
      ) {
        return {
          token: value.token,
          user: {
            id: user.id,
            employeeId: user.employeeId,
            name: user.name,
            email: user.email,
            role: user.role,
          },
          roles: value.roles,
          permissions: value.permissions,
          employeeId: value.employeeId,
          refreshToken: 'refreshToken' in value && (typeof value.refreshToken === 'string' || value.refreshToken === null)
            ? value.refreshToken
            : null,
          mustChangePassword: 'mustChangePassword' in value && typeof value.mustChangePassword === 'boolean'
            ? value.mustChangePassword
            : false,
        }
      }
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }

  localStorage.removeItem(SESSION_STORAGE_KEY)
  return null
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    session: restoreSession(),
    permissionOverrides: {} as Record<string, string[]>,
  }),
  getters: {
    token: state => state.session?.token ?? null,
    user: state => state.session?.user ?? null,
    roles: state => state.session?.roles ?? [],
    permissions: state => state.session?.permissions ?? [],
    employeeId: state => state.session?.employeeId ?? null,
    isAuthenticated: state => state.session !== null,
    role: state => state.session?.user.role ?? null,
  },
  actions: {
    saveSession(session: AuthSession) {
      this.session = session
      if (import.meta.client) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    },
    setRolePermissions(role: string, codes: string[]) {
      this.permissionOverrides[role] = codes
      if (this.session?.user.role === role) {
        this.session.permissions = [...codes]
        if (import.meta.client) localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(this.session))
      }
    },
    async login(email: string, password: string): Promise<boolean> {
      const api = authApiConfig()
      if (api.real) {
        let tokens: AuthApiTokens
        try {
          tokens = await $fetch<AuthApiTokens>(`${api.url}/login`, {
            method: 'POST',
            body: { email, password },
          })
        } catch (error) {
          if (isUnauthorized(error)) return false
          throw error
        }

        try {
          const profile = await $fetch<AuthApiProfile>(`${api.url}/me`, {
            headers: { Authorization: `Bearer ${tokens.accessToken}` },
          })
          this.saveSession(realAuthSession(profile, tokens.accessToken, tokens.refreshToken))
          return true
        } catch (error) {
          this.clearSession()
          throw error
        }
      }

      try {
        const session = await $fetch<Omit<AuthSession, 'refreshToken' | 'mustChangePassword'>>(`${api.mockBase}/api/auth/login`, {
          method: 'POST',
          body: { email, password },
        })
        this.saveSession({ ...session, refreshToken: null, mustChangePassword: false })
        return true
      } catch (error) {
        if (isUnauthorized(error)) return false
        throw error
      }
    },
    async refreshSession() {
      const token = this.token
      if (!token) return
      const api = authApiConfig()
      if (api.real) {
        const session = this.session
        const profile = await $fetch<AuthApiProfile>(`${api.url}/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        this.saveSession(realAuthSession(profile, token, session?.refreshToken ?? null))
        return
      }

      const session = this.session
      const current = await $fetch<Omit<AuthSession, 'token' | 'refreshToken' | 'mustChangePassword'>>(`${api.mockBase}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      this.saveSession({
        ...current,
        token,
        refreshToken: session?.refreshToken ?? null,
        mustChangePassword: session?.mustChangePassword ?? false,
      })
    },
    refreshTokens(): Promise<boolean> {
      if (refreshInFlight) return refreshInFlight

      const api = authApiConfig()
      const session = this.session
      if (!api.real) return Promise.resolve(false)
      if (!session?.refreshToken) {
        this.clearSession()
        return Promise.resolve(false)
      }

      const refreshToken = session.refreshToken
      refreshInFlight = (async () => {
        try {
          const tokens = await $fetch<AuthApiTokens>(`${api.url}/refresh`, {
            method: 'POST',
            body: { refreshToken },
          })
          const current = this.session
          if (!current || current.refreshToken !== refreshToken) return false
          this.saveSession({
            ...current,
            token: tokens.accessToken,
            refreshToken: tokens.refreshToken,
          })
          return true
        } catch {
          if (this.session?.refreshToken === refreshToken) this.clearSession()
          return false
        } finally {
          refreshInFlight = null
        }
      })()
      return refreshInFlight
    },
    async logout() {
      const api = authApiConfig()
      const session = this.session
      this.clearSession()
      if (api.real) {
        if (!session?.token || !session.refreshToken) return
        try {
          await $fetch(`${api.url}/logout`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${session.token}` },
            body: { refreshToken: session.refreshToken },
          })
        } catch {
          return
        }
        return
      }
      if (session?.token) {
        await $fetch(`${api.mockBase}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${session.token}` },
        })
      }
    },
    async changePassword(currentPassword: string, newPassword: string): Promise<boolean> {
      const api = authApiConfig()
      const session = this.session
      if (!api.real || !session?.token) return false

      const requestChangePassword = (token: string) => $fetch<void>(`${api.url}/change-password`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: { currentPassword, newPassword },
      })

      try {
        await requestChangePassword(session.token)
      } catch (error) {
        if (!isUnauthorized(error)) throw error
        if (!await this.refreshTokens()) return false

        const refreshedToken = this.session?.token
        if (!refreshedToken) return false
        try {
          await requestChangePassword(refreshedToken)
        } catch (retryError) {
          if (isUnauthorized(retryError)) return false
          throw retryError
        }
      }

      const signedIn = await this.login(session.user.email, newPassword)
      if (!signedIn) {
        this.clearSession()
        throw new Error('Password changed, but signing in again failed.')
      }
      return true
    },
    clearSession() {
      this.session = null
      this.permissionOverrides = {}
      if (import.meta.client) localStorage.removeItem(SESSION_STORAGE_KEY)
    },
  },
})
