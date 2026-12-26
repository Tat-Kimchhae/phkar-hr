export type HrApiModule = 'auth' | 'organization' | 'employees' | 'leave' | 'attendance' | 'reports' | 'access'

// key = the path passed to useRestApi (the mock path), value = the real API path without a leading slash.
export const HR_API_ROUTES: Record<string, {
  module: HrApiModule
  path: string
  listKey?: string
  queryParams?: string[]
  writeFields?: string[]
  actionMethods?: Record<string, 'POST' | 'PATCH' | 'PUT'>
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
  users: {
    module: 'access',
    path: 'users',
    queryParams: ['page', 'limit', 'search'],
    actionMethods: { roles: 'PUT', 'reset-password': 'POST' },
  },
  roles: {
    module: 'access',
    path: 'roles',
    queryParams: [],
  },
  'leave-types': {
    module: 'leave',
    path: 'leave/types',
    queryParams: [],
    writeFields: ['name', 'daysPerYear', 'isPaid', 'carryOver', 'requiresAttachment', 'maxDaysPerRequest'],
  },
  'leave-balances': {
    module: 'leave',
    path: 'leave/balances/me',
    queryParams: ['year'],
  },
  'leave-balance-summaries': {
    module: 'leave',
    path: 'leave/balances/me',
    queryParams: ['year'],
  },
  'leave-requests': {
    module: 'leave',
    path: 'leave/requests',
    listKey: 'requests',
    queryParams: ['status', 'employeeId', 'from', 'to', 'page', 'limit'],
    writeFields: ['leaveTypeId', 'startDate', 'endDate', 'startHalf', 'endHalf', 'reason', 'attachmentPath'],
    actionMethods: { approve: 'PATCH', reject: 'PATCH', cancel: 'PATCH' },
  },
  'leave-my-requests': {
    module: 'leave',
    path: 'leave/requests/me',
    listKey: 'requests',
    queryParams: ['status', 'page', 'limit'],
  },
  'attendance-logs': {
    module: 'attendance',
    path: 'attendance',
    listKey: 'logs',
    queryParams: ['status', 'from', 'to', 'employeeId', 'branchId', 'departmentId', 'page', 'limit'],
  },
  'attendance-my-logs': {
    module: 'attendance',
    path: 'attendance/me',
    listKey: 'logs',
    queryParams: ['status', 'from', 'to', 'page', 'limit'],
  },
  'attendance-corrections': {
    module: 'attendance',
    path: 'attendance/corrections',
    listKey: 'corrections',
    queryParams: ['status', 'employeeId', 'from', 'to', 'page', 'limit'],
    writeFields: ['workDate', 'requestedCheckIn', 'requestedCheckOut', 'reason'],
    actionMethods: { approve: 'PATCH', reject: 'PATCH' },
  },
  'attendance-my-corrections': {
    module: 'attendance',
    path: 'attendance/corrections/me',
    listKey: 'corrections',
    queryParams: ['status', 'from', 'to', 'page', 'limit'],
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