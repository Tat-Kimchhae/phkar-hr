import { Injectable } from "@nestjs/common";
import { Prisma } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AttendanceCorrectionsContract } from "../contracts/attendance-corrections.contract.js";
import type {
  AttendanceCorrectionData,
  AttendanceCorrectionListQuery,
  AttendanceCorrectionRecord,
  CorrectionDecisionTransaction,
  MyAttendanceCorrectionFilter,
} from "../contracts/attendance-corrections.contract.js";

const correctionSelection = {
  id: true,
  employeeId: true,
  attendanceLogId: true,
  workDate: true,
  requestedCheckIn: true,
  requestedCheckOut: true,
  reason: true,
  status: true,
  decidedBy: true,
  decidedAt: true,
  createdAt: true,
} as const;

@Injectable()
export class PrismaAttendanceCorrectionsRepository extends AttendanceCorrectionsContract {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  create(data: AttendanceCorrectionData): Promise<AttendanceCorrectionRecord | null> {
    return this.prisma.$transaction(async (tx) => {
      const pending = await tx.attendanceCorrection.findFirst({
        where: { employeeId: data.employeeId, workDate: data.workDate, status: "PENDING" },
        select: { id: true },
      });
      if (pending) return null;

      const log = await tx.attendanceLog.findUnique({
        where: { employeeId_workDate: { employeeId: data.employeeId, workDate: data.workDate } },
        select: { id: true },
      });
      return tx.attendanceCorrection.create({
        data: {
          ...data,
          attendanceLogId: log?.id ?? null,
          status: "PENDING",
        },
        select: correctionSelection,
      });
    });
  }

  async list(query: AttendanceCorrectionListQuery) {
    const where: Prisma.AttendanceCorrectionWhereInput = {
      employee: { companyId: query.companyId },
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
    return this.findMany(where, query.page, query.limit);
  }

  listMine(employeeId: bigint, filter: MyAttendanceCorrectionFilter) {
    return this.findMany(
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
    );
  }

  decide<T>(work: (transaction: CorrectionDecisionTransaction) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work({
      lockCorrection: async (id) => {
        await tx.$queryRaw`SELECT id FROM attendance_corrections WHERE id = ${id} FOR UPDATE`;
        return tx.attendanceCorrection.findUnique({
          where: { id },
          select: { ...correctionSelection, employee: { select: { companyId: true } } },
        });
      },
      findLog: async (employeeId, workDate) => tx.attendanceLog.findUnique({
        where: { employeeId_workDate: { employeeId, workDate } },
        select: { id: true, checkIn: true, checkOut: true },
      }),
      applyToLog: async (correction, editedBy, values) => {
        const existing = await tx.attendanceLog.findUnique({
          where: {
            employeeId_workDate: {
              employeeId: correction.employeeId,
              workDate: correction.workDate,
            },
          },
          select: { id: true },
        });
        if (existing) {
          const updated = await tx.attendanceLog.update({
            where: { id: existing.id },
            data: {
              ...(correction.requestedCheckIn !== null
                ? { checkIn: correction.requestedCheckIn }
                : {}),
              ...(correction.requestedCheckOut !== null
                ? { checkOut: correction.requestedCheckOut }
                : {}),
              status: "CORRECTED",
              reason: correction.reason,
              editedBy,
            },
            select: { id: true },
          });
          return updated.id;
        }

        const created = await tx.attendanceLog.create({
          data: {
            employeeId: correction.employeeId,
            workDate: correction.workDate,
            checkIn: values.checkIn,
            checkOut: values.checkOut,
            locationId: null,
            method: "MANUAL",
            status: "CORRECTED",
            reason: correction.reason,
            editedBy,
          },
          select: { id: true },
        });
        return created.id;
      },
      markDecided: (id, status, decidedBy, attendanceLogId) =>
        tx.attendanceCorrection.update({
          where: { id },
          data: {
            status,
            decidedBy,
            decidedAt: new Date(),
            ...(attendanceLogId === undefined ? {} : { attendanceLogId }),
          },
          select: correctionSelection,
        }),
    }));
  }

  private async findMany(
    where: Prisma.AttendanceCorrectionWhereInput,
    page: number,
    limit: number,
  ) {
    const [corrections, total] = await this.prisma.$transaction([
      this.prisma.attendanceCorrection.findMany({
        where,
        select: correctionSelection,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.attendanceCorrection.count({ where }),
    ]);
    return { corrections: corrections as AttendanceCorrectionRecord[], total };
  }
}
