import type { LeaveType } from "../../../generated/prisma/client.js";

export interface LeaveBalanceSummary {
  leaveType: Pick<LeaveType, "id" | "name">;
  entitled: number;
  used: number;
  pending: number;
}

export abstract class LeaveBalancesContract {
  abstract getBalances(
    employeeId: bigint,
    companyId: bigint,
    year: number,
  ): Promise<LeaveBalanceSummary[]>;
}
