import { BadRequestException, ConflictException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DataScopeService } from "../../data-scope/data-scope.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveRequestsContract } from "../contracts/leave-requests.contract.js";
import { CreateLeaveRequestDto } from "./dto/create-leave-request.dto.js";
import { LeaveRequestsService } from "./leave-requests.service.js";

describe("LeaveRequestsService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const transaction = {
    findLeaveType: fn(), ensureBalance: fn(), sumPendingDays: fn(),
    findOverlappingRequest: fn(), createRequest: fn(),
  };
  const requests = { transaction: fn(), list: fn(), listMine: fn(), findById: fn() };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["employee"] };
  const dto: CreateLeaveRequestDto = {
    leaveTypeId: "3", startDate: "2026-03-06", endDate: "2026-03-09",
  };
  const record = {
    id: 4n, employeeId: 7n, leaveTypeId: 3n,
    startDate: new Date("2026-03-06"), endDate: new Date("2026-03-09"),
    days: 2, reason: null, attachmentPath: null, status: "PENDING",
    createdAt: new Date("2026-03-01"), leaveType: { id: 3n, name: "Annual" },
  };
  let service: LeaveRequestsService;

  beforeEach(() => {
    jest.resetAllMocks();
    requests.transaction.mockImplementation((work: any) => work(transaction));
    transaction.findLeaveType.mockResolvedValue({
      id: 3n, daysPerYear: 10, maxDaysPerRequest: null, requiresAttachment: false,
    });
    transaction.ensureBalance.mockResolvedValue({ entitled: 10, used: 0 });
    transaction.sumPendingDays.mockResolvedValue(0);
    transaction.findOverlappingRequest.mockResolvedValue(null);
    transaction.createRequest.mockResolvedValue(record);
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
    requests.list.mockResolvedValue({ requests: [], total: 0 });
    service = new LeaveRequestsService(
      requests as unknown as LeaveRequestsContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
  });

  it("counts weekdays only and creates a pending request without balance deduction", async () => {
    const result = await service.create(actor, dto);
    expect(transaction.createRequest).toHaveBeenCalledWith(expect.objectContaining({
      employeeId: 7n, leaveTypeId: 3n, days: 2,
    }));
    expect(result.id).toBe("4");
    expect(result.days).toBe(2);
    expect(result).not.toHaveProperty("approvedBy");
  });

  it("rejects requests when existing pending days leave insufficient balance", async () => {
    transaction.sumPendingDays.mockResolvedValue(9);
    await expect(service.create(actor, dto)).rejects.toThrow("Insufficient leave balance");
    expect(transaction.createRequest).not.toHaveBeenCalled();
  });

  it("rejects overlapping requests", async () => {
    transaction.findOverlappingRequest.mockResolvedValue({
      startDate: new Date("2026-03-06"), endDate: new Date("2026-03-06"),
    });
    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    expect(transaction.createRequest).not.toHaveBeenCalled();
  });

  it("enforces maximum days and required attachments", async () => {
    transaction.findLeaveType.mockResolvedValue({
      id: 3n, daysPerYear: 10, maxDaysPerRequest: 1, requiresAttachment: false,
    });
    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(BadRequestException);
    transaction.findLeaveType.mockResolvedValue({
      id: 3n, daysPerYear: 10, maxDaysPerRequest: null, requiresAttachment: true,
    });
    await expect(service.create(actor, dto)).rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.ensureBalance).not.toHaveBeenCalled();
  });

  it("rejects weekend-only requests", async () => {
    await expect(service.create(actor, {
      ...dto, startDate: "2026-03-07", endDate: "2026-03-08",
    })).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    ["reversed", "2026-03-09", "2026-03-06"],
    ["cross-year", "2026-12-31", "2027-01-01"],
  ])("rejects %s date ranges", async (_label, startDate, endDate) => {
    await expect(service.create(actor, { ...dto, startDate, endDate }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.createRequest).not.toHaveBeenCalled();
  });

});
