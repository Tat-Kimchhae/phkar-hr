import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";
import {
  AttendanceContract,
  AttendanceLogRecord,
  CheckInData,
  CheckOutData,
} from "../contracts/attendance.contract.js";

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

@Injectable()
export class PrismaAttendanceRepository extends AttendanceContract {
  constructor(private readonly prisma: PrismaService) {
    super();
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
}
