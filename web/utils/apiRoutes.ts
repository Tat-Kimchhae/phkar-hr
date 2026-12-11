export type HrApiModule = 'auth' | 'organization' | 'employees' | 'leave' | 'attendance' | 'reports' | 'access'

// key = the path passed to useRestApi (the mock path), value = the real API path without a leading slash.
export const HR_API_ROUTES: Record<string, { module: HrApiModule; path: string; pageParam?: 'limit' }> = {
  auth: { module: 'auth', path: 'auth' },
}

export function resolveHrApi(
  path: string,
  enabledModules: string,
  base: string,
): { url: string; real: boolean } {
  const route = HR_API_ROUTES[path]
  const enabled = enabledModules.split(',').map(module => module.trim().toLowerCase())

  if (!route || !enabled.includes(route.module)) return { url: "", real: false }

  return {
    url: `${base.replace(/\/$/, "")}/${route.path}`,
    real: true,
  }
}
