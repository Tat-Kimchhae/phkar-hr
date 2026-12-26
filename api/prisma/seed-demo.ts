import 'dotenv/config'
import bcrypt from 'bcrypt'
import { PrismaPg } from '@prisma/adapter-pg'
import {
  AttendanceLogStatus,
  AttendanceMethod,
  EmployeeStatus,
  Gender,
  LeaveRequestStatus,
  PrismaClient,
} from '../generated/prisma/client.js'
import type { Prisma } from '../generated/prisma/client.js'

if (process.env.ALLOW_DEMO_SEED !== 'true') {
  throw new Error('Refusing to run demo seed unless ALLOW_DEMO_SEED=true')
}

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) throw new Error('DATABASE_URL must be set to run the demo seed')

const demoPassword = process.env.DEMO_PASSWORD
if (!demoPassword) throw new Error('DEMO_PASSWORD must be set to run the demo seed')

const database = new URL(databaseUrl)
if (!['postgres:', 'postgresql:'].includes(database.protocol)) {
  throw new Error('DATABASE_URL must use the PostgreSQL protocol')
}
const databaseName = decodeURIComponent(database.pathname.replace(/^\/+/, ''))
if (!database.hostname || !databaseName) throw new Error('DATABASE_URL must include a database host and name')

console.info(`Demo seed target: host=${database.hostname}, database=${databaseName}`)

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
})

const permissionNames = [
  'organization.manage',
  'employees.view',
  'employees.manage',
  'employees.update',
  'access.manage',
  'leave.view',
  'leave.manage',
  'attendance.view',
  'attendance.manage',
  'payroll.view',
  'payroll.manage',
  'reports.view',
  'dashboard.view',
] as const

const permissionsByRole: Record<string, readonly string[]> = {
  admin: permissionNames,
  hr: permissionNames.filter(permission => permission !== 'access.manage'),
  manager: [
    'dashboard.view',
    'employees.view',
    'leave.view',
    'leave.manage',
    'attendance.view',
    'attendance.manage',
    'reports.view',
  ],
  employee: ['employees.view', 'leave.view', 'attendance.view', 'payroll.view'],
}

const demoAccounts = [
  { email: 'admin@phkarhr.local', role: 'admin', employeeNo: 'PH-0001', firstName: 'Sokha', lastName: 'Chan', firstNameKh: 'សុខា', lastNameKh: 'ចាន់', department: 'Executive', position: 'Managing Director', managerEmail: null },
  { email: 'hr@phkarhr.local', role: 'hr', employeeNo: 'PH-0002', firstName: 'Dara', lastName: 'Sok', firstNameKh: 'ដារ៉ា', lastNameKh: 'សុខ', department: 'Human Resources', position: 'HR Officer', managerEmail: null },
  { email: 'manager@phkarhr.local', role: 'manager', employeeNo: 'PH-0003', firstName: 'Sophea', lastName: 'Lim', firstNameKh: 'សុភា', lastNameKh: 'លឹម', department: 'Operations', position: 'Operations Manager', managerEmail: null },
  { email: 'manager2@phkarhr.local', role: 'manager', employeeNo: 'PH-0004', firstName: 'Vanna', lastName: 'Chea', firstNameKh: 'វណ្ណា', lastNameKh: 'ជា', department: 'Finance', position: 'Finance Manager', managerEmail: null },
  { email: 'employee@phkarhr.local', role: 'employee', employeeNo: 'PH-0005', firstName: 'Bopha', lastName: 'Khim', firstNameKh: 'បុប្ផា', lastNameKh: 'ឃឹម', department: 'Operations', position: 'Operations Associate', managerEmail: 'manager@phkarhr.local' },
  { email: 'employee2@phkarhr.local', role: 'employee', employeeNo: 'PH-0006', firstName: 'Rithy', lastName: 'Mao', firstNameKh: 'រិទ្ធី', lastNameKh: 'ម៉ៅ', department: 'Sales', position: 'Sales Associate', managerEmail: 'manager@phkarhr.local' },
  { email: 'employee3@phkarhr.local', role: 'employee', employeeNo: 'PH-0007', firstName: 'Sreyneang', lastName: 'Heng', firstNameKh: 'ស្រីនាង', lastNameKh: 'ហេង', department: 'Administration', position: 'Office Administrator', managerEmail: 'manager2@phkarhr.local' },
] as const

const departmentDefinitions = [
  { name: 'Executive', branchName: 'Phnom Penh Office' },
  { name: 'Human Resources', branchName: 'Phnom Penh Office' },
  { name: 'Finance', branchName: 'Phnom Penh Office' },
  { name: 'Operations', branchName: 'Phnom Penh Office' },
  { name: 'Sales', branchName: 'Phnom Penh Office' },
  { name: 'Administration', branchName: 'Siem Reap Office' },
] as const
const staffDepartments = departmentDefinitions.slice(1)

const positionDefinitions = [
  { department: 'Executive', titles: ['Managing Director', 'Executive Assistant'] },
  { department: 'Human Resources', titles: ['HR Manager', 'HR Officer', 'Recruiter'] },
  { department: 'Finance', titles: ['Finance Manager', 'Accountant', 'Finance Officer'] },
  { department: 'Operations', titles: ['Operations Manager', 'Operations Associate', 'Team Lead'] },
  { department: 'Sales', titles: ['Sales Manager', 'Sales Associate'] },
  { department: 'Administration', titles: ['Branch Manager', 'Office Administrator'] },
] as const

const leaveTypeDefinitions = [
  { name: 'Annual', daysPerYear: '18', isPaid: true, carryOver: true, requiresAttachment: false, maxDaysPerRequest: '18' },
  { name: 'Sick', daysPerYear: '12', isPaid: true, carryOver: false, requiresAttachment: true, maxDaysPerRequest: '30' },
  { name: 'Special', daysPerYear: '7', isPaid: true, carryOver: false, requiresAttachment: false, maxDaysPerRequest: '7' },
  { name: 'Unpaid', daysPerYear: '0', isPaid: false, carryOver: false, requiresAttachment: false, maxDaysPerRequest: '30' },
  { name: 'Maternity', daysPerYear: '90', isPaid: true, carryOver: false, requiresAttachment: true, maxDaysPerRequest: '90' },
] as const

const dateOnly = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000)

async function seedDemo() {
  const passwordHash = await bcrypt.hash(demoPassword, 12)
  const currentYear = new Date().getFullYear()

  const totals = await prisma.$transaction(async (tx) => {
    await tx.attendanceCorrection.deleteMany()
    await tx.leaveRequest.deleteMany()
    await tx.attendanceLog.deleteMany()
    await tx.leaveBalance.deleteMany()
    await tx.notification.deleteMany()
    await tx.refreshToken.deleteMany()
    await tx.roleUser.deleteMany()
    await tx.permissionRole.deleteMany()
    await tx.user.deleteMany()
    await tx.employee.updateMany({ data: { managerId: null } })
    await tx.employee.deleteMany()
    await tx.attendanceLocation.deleteMany()
    await tx.setting.deleteMany()
    await tx.holiday.deleteMany()
    await tx.leaveType.deleteMany()
    await tx.position.deleteMany()
    await tx.department.updateMany({ data: { parentId: null } })
    await tx.department.deleteMany()
    await tx.branch.deleteMany()
    await tx.role.deleteMany()
    await tx.permission.deleteMany()
    await tx.company.deleteMany()

    const company = await tx.company.create({
      data: { name: 'Phkar HR Demo Company', taxId: 'PHKAR-HR-DEMO', defaultCurrency: 'USD' },
    })
    const branches = await Promise.all([
      tx.branch.create({ data: { companyId: company.id, name: 'Phnom Penh Office', address: 'Phnom Penh, Cambodia' } }),
      tx.branch.create({ data: { companyId: company.id, name: 'Siem Reap Office', address: 'Siem Reap, Cambodia' } }),
    ])
    const branchByName = new Map(branches.map(branch => [branch.name, branch]))
    const departmentByName = new Map<string, { id: bigint }>()
    for (const definition of departmentDefinitions) {
      const branch = branchByName.get(definition.branchName)
      if (!branch) throw new Error(`Missing branch: ${definition.branchName}`)
      const department = await tx.department.create({
        data: { branchId: branch.id, name: definition.name },
      })
      departmentByName.set(definition.name, department)
    }

    const positionByDepartmentAndTitle = new Map<string, { id: bigint }>()
    for (const definition of positionDefinitions) {
      const department = departmentByName.get(definition.department)
      if (!department) throw new Error(`Missing department: ${definition.department}`)
      for (const title of definition.titles) {
        const position = await tx.position.create({
          data: { departmentId: department.id, title },
        })
        positionByDepartmentAndTitle.set(`${definition.department}:${title}`, position)
      }
    }

    const roles = await Promise.all(['admin', 'hr', 'manager', 'employee'].map(name =>
      tx.role.create({ data: { name } }),
    ))
    const roleByName = new Map(roles.map(role => [role.name, role]))
    const permissions = await Promise.all(permissionNames.map(name =>
      tx.permission.create({ data: { name } }),
    ))
    const permissionByName = new Map(permissions.map(permission => [permission.name, permission]))
    const permissionRoleRows = roles.flatMap((role) =>
      (permissionsByRole[role.name] ?? []).map((name) => {
        const permission = permissionByName.get(name)
        if (!permission) throw new Error(`Missing permission: ${name}`)
        return { roleId: role.id, permissionId: permission.id }
      }),
    )
    await tx.permissionRole.createMany({ data: permissionRoleRows })

    const employeeDefinitions = [
      ...demoAccounts,
      ...Array.from({ length: 43 }, (_, index) => {
        const department = staffDepartments[index % staffDepartments.length]
        if (!department) throw new Error('Missing staff department')
        const position = positionDefinitions.find(item => item.department === department.name)?.titles[1]
        if (!position) throw new Error(`Missing default position for ${department.name}`)
        return {
          email: `staff${String(index + 1).padStart(2, '0')}@phkarhr.local`,
          role: null,
          employeeNo: `PH-${String(index + 8).padStart(4, '0')}`,
          firstName: `Staff${String(index + 1).padStart(2, '0')}`,
          lastName: department.name.replaceAll(' ', ''),
          firstNameKh: 'បុគ្គលិក',
          lastNameKh: `លេខ${index + 1}`,
          department: department.name,
          position,
          managerEmail: department.name === 'Finance' || department.name === 'Administration'
            ? 'manager2@phkarhr.local'
            : 'manager@phkarhr.local',
        }
      }),
    ]

    const employeeByEmail = new Map<string, { id: bigint }>()
    const employeeRows: Array<{ id: bigint; branchId: bigint; employeeNo: string }> = []
    for (const [index, definition] of employeeDefinitions.entries()) {
      const department = departmentByName.get(definition.department)
      const branch = departmentDefinitions.find(item => item.name === definition.department)
      const branchRecord = branch ? branchByName.get(branch.branchName) : undefined
      const position = positionByDepartmentAndTitle.get(`${definition.department}:${definition.position}`)
      if (!department || !branchRecord || !position) {
        throw new Error(`Missing organization data for ${definition.employeeNo}`)
      }
      const manager = definition.managerEmail ? employeeByEmail.get(definition.managerEmail) : undefined
      if (definition.managerEmail && !manager) throw new Error(`Missing manager: ${definition.managerEmail}`)
      const employee = await tx.employee.create({
        data: {
          companyId: company.id,
          branchId: branchRecord.id,
          departmentId: department.id,
          positionId: position.id,
          managerId: manager?.id ?? null,
          employeeNo: definition.employeeNo,
          firstName: definition.firstName,
          lastName: definition.lastName,
          firstNameKh: definition.firstNameKh,
          lastNameKh: definition.lastNameKh,
          gender: index % 2 === 0 ? Gender.MALE : Gender.FEMALE,
          dob: new Date(Date.UTC(currentYear - 25 - (index % 15), index % 12, 15)),
          phone: `+855 12 555 ${String(index + 1).padStart(3, '0')}`,
          email: definition.email,
          hireDate: new Date(Date.UTC(currentYear - 1 - (index % 5), index % 12, 1)),
          status: EmployeeStatus.ACTIVE,
        },
      })
      employeeByEmail.set(definition.email, employee)
      employeeRows.push(employee)
    }

    const userByEmail = new Map<string, { id: bigint }>()
    for (const definition of demoAccounts) {
      const employee = employeeByEmail.get(definition.email)
      const role = roleByName.get(definition.role)
      if (!employee || !role) throw new Error(`Missing employee or role for ${definition.email}`)
      const user = await tx.user.create({
        data: {
          employeeId: employee.id,
          email: definition.email,
          password: passwordHash,
          isActive: true,
          mustChangePassword: false,
        },
      })
      userByEmail.set(definition.email, user)
      await tx.roleUser.create({ data: { userId: user.id, roleId: role.id } })
    }

    const leaveTypes = await Promise.all(leaveTypeDefinitions.map(data =>
      tx.leaveType.create({ data: { companyId: company.id, ...data } }),
    ))
    const leaveTypeByName = new Map(leaveTypes.map(type => [type.name, type]))
    await tx.leaveBalance.createMany({
      data: employeeRows.flatMap(employee => leaveTypes.map(leaveType => ({
        employeeId: employee.id,
        leaveTypeId: leaveType.id,
        year: currentYear,
        entitled: leaveType.daysPerYear,
        used: 0,
      }))),
    })

    await tx.setting.create({
      data: {
        companyId: company.id,
        workWeek: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
        workStartTime: new Date('1970-01-01T08:00:00.000Z'),
        graceMinutes: 15,
        defaultCurrency: 'USD',
      },
    })

    const locationRows = await Promise.all(branches.map((branch, index) =>
      tx.attendanceLocation.create({
        data: {
          branchId: branch.id,
          name: branch.name,
          latitude: index === 0 ? '11.5564' : '13.3633',
          longitude: index === 0 ? '104.9282' : '103.8564',
          radiusM: 150,
        },
      }),
    ))
    const locationByBranch = new Map(locationRows.map(location => [location.branchId, location]))

    const holidayDates = [
      [1, 1, 'International New Year'],
      [4, 14, 'Khmer New Year'],
      [11, 9, 'Independence Day'],
      [11, 10, 'Water Festival Holiday'],
      [12, 29, 'Year End Holiday'],
    ] as const
    const holidayDateKeys = new Set(holidayDates.map(([month, day]) =>
      `${currentYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    ))
    await tx.holiday.createMany({
      data: holidayDates.map(([month, day, name]) => ({
        companyId: company.id,
        holidayDate: new Date(Date.UTC(currentYear, month - 1, day)),
        name,
      })),
    })

    const today = dateOnly(new Date())
    const attendanceStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 2, 1))
    const attendanceRows: Prisma.AttendanceLogCreateManyInput[] = []
    for (let day = new Date(attendanceStart), dayIndex = 0; day <= today; day = addDays(day, 1), dayIndex += 1) {
      if (
        day.getUTCDay() === 0
        || day.getUTCDay() === 6
        || holidayDateKeys.has(day.toISOString().slice(0, 10))
      ) continue
      for (const [employeeIndex, employee] of employeeRows.entries()) {
        const pattern = (dayIndex + employeeIndex * 7) % 31
        const status = pattern === 0
          ? AttendanceLogStatus.ABSENT
          : pattern % 8 === 0
            ? AttendanceLogStatus.LATE
            : AttendanceLogStatus.PRESENT
        const absent = status === AttendanceLogStatus.ABSENT
        const checkIn = absent ? null : new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), status === AttendanceLogStatus.LATE ? 8 : 7, status === AttendanceLogStatus.LATE ? 35 : 55))
        const checkOut = absent ? null : new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 17))
        const location = locationByBranch.get(employee.branchId)
        if (!location) throw new Error(`Missing attendance location for ${employee.employeeNo}`)
        attendanceRows.push({
          employeeId: employee.id,
          locationId: location.id,
          workDate: new Date(day),
          checkIn,
          checkOut,
          checkInLat: absent ? null : location.latitude,
          checkInLng: absent ? null : location.longitude,
          checkOutLat: absent ? null : location.latitude,
          checkOutLng: absent ? null : location.longitude,
          method: AttendanceMethod.WEB,
          reason: absent ? 'No check-in recorded' : null,
          status,
        })
      }
    }
    await tx.attendanceLog.createMany({ data: attendanceRows })

    const managerUser = userByEmail.get('manager@phkarhr.local')
    if (!managerUser) throw new Error('Missing demo manager account')
    const requestStatuses = [
      { status: LeaveRequestStatus.PENDING, offset: 5, employeeEmail: 'employee@phkarhr.local', leaveTypeName: 'Annual' },
      { status: LeaveRequestStatus.APPROVED, offset: -25, employeeEmail: 'employee2@phkarhr.local', leaveTypeName: 'Sick' },
      { status: LeaveRequestStatus.REJECTED, offset: -45, employeeEmail: 'employee3@phkarhr.local', leaveTypeName: 'Annual' },
      { status: LeaveRequestStatus.CANCELLED, offset: -60, employeeEmail: 'employee@phkarhr.local', leaveTypeName: 'Sick' },
    ]
    const leaveRequests = requestStatuses.map(({ status, offset, employeeEmail, leaveTypeName }) => {
      const employee = employeeByEmail.get(employeeEmail)
      const leaveType = leaveTypeByName.get(leaveTypeName)
      if (!employee || !leaveType) throw new Error(`Missing leave request data for ${status}`)
      const startDate = dateOnly(addDays(today, offset))
      const endDate = dateOnly(addDays(startDate, 1))
      const decided = status === LeaveRequestStatus.APPROVED || status === LeaveRequestStatus.REJECTED
      return {
        employeeId: employee.id,
        leaveTypeId: leaveType.id,
        startDate,
        endDate,
        days: '2.00',
        reason: `Demo ${status.toLowerCase()} request`,
        status,
        approvedBy: decided ? managerUser.id : null,
        approvedAt: decided ? addDays(startDate, -3) : null,
        cancelledAt: status === LeaveRequestStatus.CANCELLED ? addDays(startDate, -3) : null,
      }
    })
    await tx.leaveRequest.createMany({ data: leaveRequests })
    const approvedRequest = leaveRequests.find(request => request.status === LeaveRequestStatus.APPROVED)
    if (approvedRequest) {
      await tx.leaveBalance.updateMany({
        where: {
          employeeId: approvedRequest.employeeId,
          leaveTypeId: approvedRequest.leaveTypeId,
          year: currentYear,
        },
        data: { used: approvedRequest.days },
      })
    }

    return {
      employees: employeeRows.length,
      users: demoAccounts.length,
      branches: branches.length,
      departments: departmentDefinitions.length,
      roles: roles.length,
      permissions: permissions.length,
      leaveTypes: leaveTypes.length,
      attendanceLogs: attendanceRows.length,
      leaveRequests: leaveRequests.length,
    }
  }, { maxWait: 10_000, timeout: 120_000 })

  console.info(
    `Demo seed complete: ${totals.employees} employees, ${totals.users} linked users, ${totals.branches} branches, ${totals.departments} departments, ${totals.roles} roles, ${totals.permissions} permissions, ${totals.leaveTypes} leave types, ${totals.attendanceLogs} attendance logs, ${totals.leaveRequests} leave requests.`,
  )
}

seedDemo()
  .catch((error: unknown) => {
    console.error('Demo seed failed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
