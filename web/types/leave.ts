import type { BaseRecord } from './common'

export type LeaveRequestStatus = string

export interface LeaveType extends BaseRecord {
  name: string
  daysPerYear: number
  isPaid: boolean
  carryOver: boolean
  requiresAttachment: boolean
  maxDaysPerRequest?: number
}

export interface LeaveBalance extends BaseRecord {
  employeeId: string
  leaveTypeId: string
  year: number
  entitled: number
  used: number
  pendingDays?: number
  remaining?: number
}

export interface LeaveRequest extends BaseRecord {
  employeeId: string
  leaveTypeId: string
  startDate: string
  endDate: string
  days: number
  startHalf: boolean | string | null
  endHalf: boolean | string | null
  halfDayPeriod?: string | null
  reason: string | null
  attachmentPath: string | null
  status: LeaveRequestStatus
  approvedBy: string | null
  approvedAt: string | null
  cancelledAt: string | null
  reviewerComment?: string | null
}

export interface CreateLeaveRequest {
  leaveTypeId: string
  startDate: string
  endDate: string
  startHalf?: boolean
  endHalf?: boolean
  reason?: string
  attachmentPath?: string
}
