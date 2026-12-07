import type {
  AttendanceCorrection,
  AttendanceCorrectionStatus,
} from "../../../generated/prisma/client.js";

export type AttendanceCorrectionRecord = Pick<
  AttendanceCorrection,
  | "id"
  | "employeeId"
  | "attendanceLogId"
  | "workDate"
  | "requestedCheckIn"
  | "requestedCheckOut"
  | "reason"
  | "status"
  | "decidedBy"
  | "decidedAt"
  | "createdAt"
>;

export interface AttendanceCorrectionData {
  employeeId: bigint;
  workDate: Date;
  requestedCheckIn?: Date;
  requestedCheckOut?: Date;
  reason: string;
}

export interface AttendanceCorrectionListQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  employeeId?: bigint;
  status?: AttendanceCorrectionStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface MyAttendanceCorrectionFilter {
  status?: AttendanceCorrectionStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export interface CorrectionDecisionTransaction {
  lockCorrection(
    id: bigint,
  ): Promise<(AttendanceCorrectionRecord & { employee: { companyId: bigint } }) | null>;
  findLog(
    employeeId: bigint,
    workDate: Date,
  ): Promise<{ id: bigint; checkIn: Date | null; checkOut: Date | null } | null>;
  applyToLog(
    correction: AttendanceCorrectionRecord,
    editedBy: bigint,
    values: { checkIn: Date | null; checkOut: Date | null },
  ): Promise<bigint>;
  markDecided(
    id: bigint,
    status: "APPROVED" | "REJECTED",
    decidedBy: bigint,
    attendanceLogId?: bigint,
  ): Promise<AttendanceCorrectionRecord>;
}

export abstract class AttendanceCorrectionsContract {
  abstract create(data: AttendanceCorrectionData): Promise<AttendanceCorrectionRecord | null>;
  abstract list(query: AttendanceCorrectionListQuery): Promise<{
    corrections: AttendanceCorrectionRecord[];
    total: number;
  }>;
  abstract listMine(
    employeeId: bigint,
    filter: MyAttendanceCorrectionFilter,
  ): Promise<{ corrections: AttendanceCorrectionRecord[]; total: number }>;
  abstract decide<T>(
    work: (transaction: CorrectionDecisionTransaction) => Promise<T>,
  ): Promise<T>;
}
