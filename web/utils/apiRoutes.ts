export type HrApiModule = 'auth' | 'organization' | 'employees' | 'leave' | 'attendance' | 'reports' | 'access'

// key = the path passed to useRestApi (the mock path), value = the real API path without a leading slash.
export const HR_API_ROUTES: Record<string, {
  module: HrApiModule
  path: string
  listKey?: string
  queryParams?: string[]
  writeFields?: string[]
  actionMethods?: Record<string, 'POST' | 'PATCH'>
}> = {
  auth: { module: 'auth', path: 'auth' },
  branches: {
    module: 'organization',
    path: 'organization/branches',
    queryParams: [],
    writeFields: ['name', 'address'],
  },
  departments: {
    module: 'organization',
    path: 'organization/departments',
    queryParams: ['branchId'],
    writeFields: ['branchId', 'parentId', 'name'],
  },
  positions: {
    module: 'organization',
    path: 'organization/positions',
    queryParams: ['departmentId'],
    writeFields: ['departmentId', 'title'],
  },
  employees: {
    module: 'employees',
    path: 'employees',
    listKey: 'employees',
    queryParams: ['status', 'branchId', 'departmentId', 'search', 'page', 'limit'],
    writeFields: [
      'employeeNo',
      'firstName',
      'lastName',
      'firstNameKh',
      'lastNameKh',
      'gender',
      'dob',
      'phone',
      'email',
      'hireDate',
      'branchId',
      'departmentId',
      'positionId',
      'managerId',
    ],
    actionMethods: { terminate: 'PATCH' },
  },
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
