import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { AttendanceCorrectionsContract } from "./contracts/attendance-corrections.contract.js";
import type { AttendanceCorrectionRecord } from "./contracts/attendance-corrections.contract.js";
import { CreateAttendanceCorrectionDto } from "./dto/attendance-correction.dto.js";
import { AttendanceCorrectionsService } from "./attendance-corrections.service.js";

describe("AttendanceCorrectionsService", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const fn = () => jest.fn<(...args: any[]) => any>();
  const corrections = {
    create: fn(),
    list: fn(),
    listMine: fn(),
    decide: fn(),
  };
  const transaction = {
    lockCorrection: fn(),
    findLog: fn(),
    applyToLog: fn(),
    markDecided: fn(),
  };
  const attendance = { findLog: fn() };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["manager"] };
  const requestedCheckIn = new Date("2026-12-07T01:00:00.000Z");
  const requestedCheckOut = new Date("2026-12-07T10:00:00.000Z");
  const correction: AttendanceCorrectionRecord & { employee: { companyId: bigint } } = {
    id: 4n,
    employeeId: 8n,
    attendanceLogId: 22n,
    workDate: new Date("2026-12-07T00:00:00.000Z"),
    requestedCheckIn,
    requestedCheckOut,
    reason: "Missed check-in",
    status: "PENDING",
    decidedBy: null,
    decidedAt: null,
    createdAt: new Date("2026-12-07T11:00:00.000Z"),
    employee: { companyId: 1n },
  };
  const createdCorrection: AttendanceCorrectionRecord = {
    id: 5n,
    employeeId: 7n,
    attendanceLogId: 22n,
    workDate: new Date("2026-12-07T00:00:00.000Z"),
    requestedCheckIn,
    requestedCheckOut: null,
    reason: "Missed check-in",
    status: "PENDING",
    decidedBy: null,
    decidedAt: null,
    createdAt: new Date("2026-12-07T11:00:00.000Z"),
  };
  let service: AttendanceCorrectionsService;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-07T12:00:00.000Z"));
    jest.resetAllMocks();
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [8n, 10n] });
    corrections.create.mockResolvedValue(createdCorrection);
    corrections.list.mockResolvedValue({ corrections: [], total: 0 });
    corrections.listMine.mockResolvedValue({ corrections: [], total: 0 });
    corrections.decide.mockImplementation((work) => work(transaction));
    transaction.lockCorrection.mockResolvedValue(correction);
    transaction.findLog.mockResolvedValue({
      id: 22n,
      checkIn: new Date("2026-12-07T00:30:00.000Z"),
      checkOut: new Date("2026-12-07T10:00:00.000Z"),
    });
    transaction.applyToLog.mockResolvedValue(22n);
    transaction.markDecided.mockImplementation((id, status, decidedBy, attendanceLogId) =>
      Promise.resolve({
        ...correction,
        id,
        status,
        decidedBy,
        attendanceLogId: attendanceLogId ?? correction.attendanceLogId,
        decidedAt: new Date("2026-12-07T12:00:00.000Z"),
      }));
    service = new AttendanceCorrectionsService(
      corrections as unknown as AttendanceCorrectionsContract,
      attendance as unknown as AttendanceContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
  });

  it("creates and serializes a correction request", async () => {
    const dto: CreateAttendanceCorrectionDto = {
      workDate: "2026-12-07",
      requestedCheckIn: "2026-12-07T08:00:00+07:00",
      reason: "Missed check-in",
    };
    const result = await service.create(actor, dto);
    expect(corrections.create).toHaveBeenCalledWith({
      employeeId: 7n,
      workDate: new Date("2026-12-07T00:00:00.000Z"),
      requestedCheckIn: new Date("2026-12-07T01:00:00.000Z"),
      reason: "Missed check-in",
    });
    expect(result.id).toBe("5");
    expect(result.employeeId).toBe("7");
    expect(result.requestedCheckIn).toBe("2026-12-07T01:00:00.000Z");
  });

  it("requires at least one requested time", async () => {
    await expect(service.create(actor, {
      workDate: "2026-12-07",
      reason: "No time",
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(corrections.create).not.toHaveBeenCalled();
  });

  it("rejects a future work date", async () => {
    await expect(service.create(actor, {
      workDate: "2026-12-08",
      requestedCheckIn: "2026-12-08T08:00:00+07:00",
      reason: "Future correction",
    })).rejects.toThrow("Cannot correct a future date");
    expect(corrections.create).not.toHaveBeenCalled();
  });

  it("rejects a requested time outside the work date in Phnom Penh", async () => {
    await expect(service.create(actor, {
      workDate: "2026-12-07",
      requestedCheckIn: "2026-12-07T17:30:00Z",
      reason: "Wrong date",
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(corrections.create).not.toHaveBeenCalled();
  });

  it("rejects check-out at or before check-in", async () => {
    await expect(service.create(actor, {
      workDate: "2026-12-07",
      requestedCheckIn: "2026-12-07T09:00:00+07:00",
      requestedCheckOut: "2026-12-07T08:59:00+07:00",
      reason: "Invalid order",
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(corrections.create).not.toHaveBeenCalled();
  });

  it("conflicts when a pending correction already exists", async () => {
    corrections.create.mockResolvedValue(null);
    await expect(service.create(actor, {
      workDate: "2026-12-07",
      requestedCheckIn: "2026-12-07T08:00:00+07:00",
      reason: "Duplicate",
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it("approves against an existing log using merged attendance times", async () => {
    const pending = { ...correction, requestedCheckOut: null };
    transaction.lockCorrection.mockResolvedValue(pending);
    const result = await service.approve(actor, 4n);
    expect(transaction.applyToLog).toHaveBeenCalledWith(pending, 9n, {
      checkIn: requestedCheckIn,
      checkOut: new Date("2026-12-07T10:00:00.000Z"),
    });
    expect(transaction.markDecided).toHaveBeenCalledWith(4n, "APPROVED", 9n, 22n);
    expect(result.status).toBe("APPROVED");
  });

  it("approves a correction when no attendance log exists yet", async () => {
    transaction.findLog.mockResolvedValue(null);
    await service.approve(actor, 4n);
    expect(transaction.applyToLog).toHaveBeenCalledWith(correction, 9n, {
      checkIn: requestedCheckIn,
      checkOut: requestedCheckOut,
    });
    expect(transaction.markDecided).toHaveBeenCalledWith(4n, "APPROVED", 9n, 22n);
  });

  it("rejects an approval whose merged times are invalid", async () => {
    transaction.lockCorrection.mockResolvedValue({
      ...correction,
      requestedCheckIn: null,
      requestedCheckOut: new Date("2026-12-07T10:00:00.000Z"),
    });
    transaction.findLog.mockResolvedValue({
      id: 22n,
      checkIn: new Date("2026-12-07T10:00:00.000Z"),
      checkOut: null,
    });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ConflictException);
    expect(transaction.applyToLog).not.toHaveBeenCalled();
  });

  it("rejects without applying anything to the attendance log", async () => {
    await service.reject(actor, 4n);
    expect(transaction.applyToLog).not.toHaveBeenCalled();
    expect(transaction.findLog).not.toHaveBeenCalled();
    expect(transaction.markDecided).toHaveBeenCalledWith(4n, "REJECTED", 9n);
  });

  it("prevents self-approval even for an admin", async () => {
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 8n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
    await expect(service.approve({ ...actor, roles: ["admin"] }, 4n))
      .rejects.toBeInstanceOf(ForbiddenException);
  });

  it("conflicts when the correction is not pending", async () => {
    transaction.lockCorrection.mockResolvedValue({ ...correction, status: "REJECTED" });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ConflictException);
  });

  it("forbids decisions outside the actor's data scope", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [10n] });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("hides corrections from another company", async () => {
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 2n });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("limits manager correction lists to scope employee ids", async () => {
    await service.list(actor, { page: 1, limit: 20 });
    expect(corrections.list).toHaveBeenCalledWith(expect.objectContaining({
      companyId: 1n,
      employeeIds: [8n, 10n],
    }));
  });

  it("rejects inverted correction list date ranges", async () => {
    await expect(service.list(actor, {
      from: "2026-12-08",
      to: "2026-12-07",
      page: 1,
      limit: 20,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(corrections.list).not.toHaveBeenCalled();
  });
});
