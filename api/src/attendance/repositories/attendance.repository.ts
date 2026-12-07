import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  AttendanceListItem,
  AttendanceListQuery,
  AttendanceContract,
  AttendanceLogRecord,
  CheckInData,
  CheckOutData,
  MyAttendanceListFilter,
  SystemAttendanceLogData,
} from "../contracts/attendance.contract.js";
import { settingStartMinutes } from "../attendance-rules.js";

const logSelection = {
  id: true,
  employeeId: true,
  locationId: true,
  workDate: true,
  checkIn: true,
  checkOut: true,
  status: true,
  method: true,
  gpsAccuracyM: true,
} as const;

const listSelection = {
  ...logSelection,
  employee: {
    select: {
      employeeNo: true,
      firstName: true,
      lastName: true,
      firstNameKh: true,
      lastNameKh: true,
      departmentId: true,
      branchId: true,
    },
  },
} as const;

@Injectable()
export class PrismaAttendanceRepository extends AttendanceContract {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async list(query: AttendanceListQuery) {
    const where: Prisma.AttendanceLogWhereInput = {
      employee: {
        companyId: query.companyId,
        ...(query.branchId !== undefined ? { branchId: query.branchId } : {}),
        ...(query.departmentId !== undefined ? { departmentId: query.departmentId } : {}),
      },
      ...(query.employeeIds ? { employeeId: { in: query.employeeIds } } : {}),
      ...(query.employeeId !== undefined ? { employeeId: query.employeeId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.from || query.to ? {
        workDate: {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lte: query.to } : {}),
        },
      } : {}),
    };
    return this.findMany<AttendanceListItem[]>(
      where,
      query.page,
      query.limit,
      listSelection,
    );
  }

  listMine(employeeId: bigint, filter: MyAttendanceListFilter) {
    return this.findMany<AttendanceLogRecord[]>(
      {
        employeeId,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.from || filter.to ? {
          workDate: {
            ...(filter.from ? { gte: filter.from } : {}),
            ...(filter.to ? { lte: filter.to } : {}),
          },
        } : {}),
      },
      filter.page,
      filter.limit,
      logSelection,
    );
  }

  async findBranchLocations(employeeId: bigint) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { branchId: true },
    });
    if (!employee) return [];

    const locations = await this.prisma.attendanceLocation.findMany({
      where: { branchId: employee.branchId },
      select: { id: true, name: true, latitude: true, longitude: true, radiusM: true },
    });
    return locations.map((location) => ({
      ...location,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
    }));
  }

  findLog(employeeId: bigint, workDate: Date): Promise<AttendanceLogRecord | null> {
    return this.prisma.attendanceLog.findUnique({
      where: { employeeId_workDate: { employeeId, workDate } },
      select: logSelection,
    });
  }

  async createCheckIn(data: CheckInData): Promise<AttendanceLogRecord | null> {
    try {
      return await this.prisma.attendanceLog.create({
        data: {
          employeeId: data.employeeId,
          locationId: data.locationId,
          workDate: data.workDate,
          checkIn: data.checkIn,
          checkInLat: data.lat,
          checkInLng: data.lng,
          gpsAccuracyM: data.accuracyM,
          isMockLocation: data.isMockLocation,
          ...(data.deviceId === undefined ? {} : { deviceId: data.deviceId }),
          method: data.method,
          status: data.status,
        },
        select: logSelection,
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        return null;
      }
      throw error;
    }
  }

  setCheckOut(logId: bigint, data: CheckOutData): Promise<AttendanceLogRecord> {
    return this.prisma.attendanceLog.update({
      where: { id: logId },
      data: {
        checkOut: data.checkOut,
        checkOutLat: data.lat,
        checkOutLng: data.lng,
      },
      select: logSelection,
    });
  }

  async findAttendanceSettings(employeeId: bigint) {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: { companyId: true },
    });
    if (!employee) return null;

    const settings = await this.prisma.setting.findUnique({
      where: { companyId: employee.companyId },
      select: { workStartTime: true, graceMinutes: true },
    });
    if (!settings) return null;
    return {
      startMinutes: settingStartMinutes(settings.workStartTime),
      graceMinutes: settings.graceMinutes,
    };
  }

  async findDayContext(companyId: bigint, workDate: Date) {
    const [settings, holidays] = await this.prisma.$transaction([
      this.prisma.setting.findUnique({
        where: { companyId },
        select: { workWeek: true },
      }),
      this.prisma.holiday.findMany({
        where: { companyId, holidayDate: workDate },
        select: { holidayDate: true },
      }),
    ]);
    if (!settings) return null;
    return {
      workWeek: settings.workWeek,
      holidayDates: holidays.map((holiday) => holiday.holidayDate),
    };
  }

  async findEmployeesWithoutLog(companyId: bigint, workDate: Date) {
    const employees = await this.prisma.employee.findMany({
      where: {
        companyId,
        status: "ACTIVE",
        hireDate: { lte: workDate },
        OR: [{ terminationDate: null }, { terminationDate: { gt: workDate } }],
        attendanceLogs: { none: { workDate } },
      },
      select: {
        id: true,
        leaveRequests: {
          where: {
            status: "APPROVED",
            startDate: { lte: workDate },
            endDate: { gte: workDate },
          },
          select: { id: true },
          take: 1,
        },
      },
    });
    return employees.map((employee) => ({
      employeeId: employee.id,
      onLeave: employee.leaveRequests.length > 0,
    }));
  }

  async createSystemLogs(rows: SystemAttendanceLogData[]): Promise<number> {
    const result = await this.prisma.attendanceLog.createMany({
      data: rows.map((row) => ({
        employeeId: row.employeeId,
        workDate: row.workDate,
        status: row.status,
        method: "MANUAL",
        reason: "Auto-marked by system",
      })),
      skipDuplicates: true,
    });
    return result.count;
  }

  private async findMany<T extends AttendanceLogRecord[] | AttendanceListItem[]>(
    where: Prisma.AttendanceLogWhereInput,
    page: number,
    limit: number,
    select: typeof logSelection | typeof listSelection,
  ): Promise<{ logs: T; total: number }> {
    const [logs, total] = await this.prisma.$transaction([
      this.prisma.attendanceLog.findMany({
        where,
        select,
        orderBy: [{ workDate: "desc" }, { employeeId: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.attendanceLog.count({ where }),
    ]);
    return {
      logs: logs as T,
      total,
    };
  }
}
