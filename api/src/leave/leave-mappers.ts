import { LeaveRequestRecord } from "./contracts/leave-requests.contract.js";

export function serializeLeaveRequest(request: LeaveRequestRecord) {
  return {
    id: request.id.toString(),
    employeeId: request.employeeId.toString(),
    leaveTypeId: request.leaveTypeId.toString(),
    leaveType: { id: request.leaveType.id.toString(), name: request.leaveType.name },
    startDate: request.startDate.toISOString().slice(0, 10),
    endDate: request.endDate.toISOString().slice(0, 10),
    startHalf: request.startHalf,
    endHalf: request.endHalf,
    days: Number(request.days),
    reason: request.reason,
    attachmentPath: request.attachmentPath,
    status: request.status,
    createdAt: request.createdAt.toISOString(),
  };
}
