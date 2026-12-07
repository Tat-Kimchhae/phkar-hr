import type {
  LeaveRequest,
  LeaveRequestStatus,
  LeaveType,
} from "../../../generated/prisma/client.js";

export interface LeaveRequestData {
  employeeId: bigint;
  leaveTypeId: bigint;
  startDate: Date;
  endDate: Date;
  startHalf: boolean;
  endHalf: boolean;
  days: number;
  reason?: string;
  attachmentPath?: string;
}

export interface LeaveRequestListQuery {
  companyId: bigint;
  employeeIds?: bigint[];
  employeeId?: bigint;
  status?: LeaveRequestStatus;
  from?: Date;
  to?: Date;
  page: number;
  limit: number;
}

export type LeaveRequestRecord = Pick<
  LeaveRequest,
  "id" | "employeeId" | "leaveTypeId" | "startDate" | "endDate" | "days" |
  "startHalf" | "endHalf" | "reason" | "attachmentPath" | "status" | "createdAt"
> & { leaveType: Pick<LeaveType, "id" | "name"> };

export type LeaveRequestDetail = LeaveRequestRecord & {
  employee: { companyId: bigint };
};

export interface LeaveRequestTransaction {
  findLeaveType(id: bigint, companyId: bigint): Promise<LeaveType | null>;
  ensureBalance(
    employeeId: bigint,
    leaveTypeId: bigint,
    year: number,
    entitled: number,
  ): Promise<{ entitled: number; used: number }>;
  sumPendingDays(employeeId: bigint, leaveTypeId: bigint, year: number): Promise<number>;
  findOverlappingRequest(
    employeeId: bigint,
    startDate: Date,
    endDate: Date,
  ): Promise<{ startDate: Date; endDate: Date } | null>;
  createRequest(data: LeaveRequestData): Promise<LeaveRequestRecord>;
}

export interface LeaveDecisionTransaction {
  lockRequest(id: bigint): Promise<(LeaveRequestDetail & { leaveTypeId: bigint }) | null>;
  lockBalance(
    employeeId: bigint,
    leaveTypeId: bigint,
    year: number,
  ): Promise<{ entitled: number; used: number } | null>;
  markDecided(
    id: bigint,
    status: "APPROVED" | "REJECTED",
    approvedBy: bigint,
  ): Promise<LeaveRequestRecord>;
  markCancelled(id: bigint): Promise<LeaveRequestRecord>;
  addUsedDays(employeeId: bigint, leaveTypeId: bigint, year: number, days: number): Promise<void>;
}

export abstract class LeaveRequestsContract {
  abstract transaction<T>(
    work: (transaction: LeaveRequestTransaction) => Promise<T>,
  ): Promise<T>;
  abstract decide<T>(
    work: (transaction: LeaveDecisionTransaction) => Promise<T>,
  ): Promise<T>;
  abstract list(query: LeaveRequestListQuery): Promise<{
    requests: LeaveRequestRecord[];
    total: number;
  }>;
  abstract findById(id: bigint): Promise<LeaveRequestDetail | null>;
  abstract listMine(
    employeeId: bigint,
    filter: { status?: LeaveRequestStatus; page: number; limit: number },
  ): Promise<{ requests: LeaveRequestRecord[]; total: number }>;
}
