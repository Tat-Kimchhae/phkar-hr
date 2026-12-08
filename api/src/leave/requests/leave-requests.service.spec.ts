import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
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
  const decisionTransaction = {
    lockRequest: fn(), lockBalance: fn(), markDecided: fn(), markCancelled: fn(), addUsedDays: fn(),
  };
  const requests = { transaction: fn(), decide: fn(), list: fn(), listMine: fn(), findById: fn() };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["employee"] };
  const dto: CreateLeaveRequestDto = {
    leaveTypeId: "3", startDate: "2026-03-06", endDate: "2026-03-09",
  };
  const record = {
    id: 4n, employeeId: 7n, leaveTypeId: 3n,
    startDate: new Date("2026-03-06"), endDate: new Date("2026-03-09"),
    startHalf: false, endHalf: false, days: 2, reason: null, attachmentPath: null, status: "PENDING",
    createdAt: new Date("2026-03-01"), leaveType: { id: 3n, name: "Annual" },
  };
  let service: LeaveRequestsService;

  beforeEach(() => {
    jest.resetAllMocks();
    requests.transaction.mockImplementation((work: any) => work(transaction));
    requests.decide.mockImplementation((work: any) => work(decisionTransaction));
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 8n, employee: { companyId: 1n },
    });
    decisionTransaction.lockBalance.mockResolvedValue({ entitled: 10, used: 0 });
    decisionTransaction.markDecided.mockImplementation((_id: bigint, status: "APPROVED" | "REJECTED") =>
      Promise.resolve({ ...record, employeeId: 8n, status }));
    decisionTransaction.markCancelled.mockImplementation(() =>
      Promise.resolve({ ...record, status: "CANCELLED" }));
    transaction.findLeaveType.mockResolvedValue({
      id: 3n, daysPerYear: 10, maxDaysPerRequest: null, requiresAttachment: false,
    });
    transaction.ensureBalance.mockResolvedValue({ entitled: 10, used: 0 });
    transaction.sumPendingDays.mockResolvedValue(0);
    transaction.findOverlappingRequest.mockResolvedValue(null);
    transaction.createRequest.mockImplementation((data: any) =>
      Promise.resolve({ ...record, ...data }));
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
      employeeId: 7n, leaveTypeId: 3n, startHalf: false, endHalf: false, days: 2,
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

  it("stores half-day flags and fractional days", async () => {
    const halfDay = await service.create(actor, {
      ...dto, startDate: "2026-03-06", endDate: "2026-03-06", startHalf: true,
    });
    expect(halfDay.days).toBe(0.5);
    expect(halfDay.startHalf).toBe(true);
    expect(halfDay.endHalf).toBe(false);
    expect(transaction.createRequest).toHaveBeenCalledWith(expect.objectContaining({
      startHalf: true, endHalf: false, days: 0.5,
    }));

    transaction.ensureBalance.mockResolvedValue({ entitled: 2.5, used: 0 });
    const partialRange = await service.create(actor, {
      ...dto, startDate: "2026-03-04", endDate: "2026-03-06", startHalf: true,
    });
    expect(partialRange.days).toBe(2.5);
    expect(transaction.createRequest).toHaveBeenLastCalledWith(expect.objectContaining({
      startHalf: true, endHalf: false, days: 2.5,
    }));

    transaction.ensureBalance.mockResolvedValue({ entitled: 2.49, used: 0 });
    await expect(service.create(actor, {
      ...dto, startDate: "2026-03-04", endDate: "2026-03-06", startHalf: true,
    })).rejects.toBeInstanceOf(ConflictException);
  });

  it.each([
    ["reversed", "2026-03-09", "2026-03-06"],
    ["cross-year", "2026-12-31", "2027-01-01"],
  ])("rejects %s date ranges", async (_label, startDate, endDate) => {
    await expect(service.create(actor, { ...dto, startDate, endDate }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(transaction.createRequest).not.toHaveBeenCalled();
  });

  it("approves a request and deducts its used days", async () => {
    const result = await service.approve(actor, 4n);
    expect(result.status).toBe("APPROVED");
    expect(decisionTransaction.addUsedDays).toHaveBeenCalledWith(8n, 3n, 2026, 2);
    expect(decisionTransaction.markDecided).toHaveBeenCalledWith(4n, "APPROVED", 9n);
  });

  it("approves when the remaining balance exactly equals the requested days", async () => {
    decisionTransaction.lockBalance.mockResolvedValue({ entitled: 2, used: 0 });

    await expect(service.approve(actor, 4n)).resolves.toMatchObject({ status: "APPROVED" });
    expect(decisionTransaction.addUsedDays).toHaveBeenCalledWith(8n, 3n, 2026, 2);
  });

  it("rejects approval when the remaining balance is short by half a day", async () => {
    decisionTransaction.lockBalance.mockResolvedValue({ entitled: 2, used: 0.5 });

    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ConflictException);
    expect(decisionTransaction.addUsedDays).not.toHaveBeenCalled();
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it.each([0.5, 2.5])("adds fractional request days to used (%s days)", async (days) => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, days, employeeId: 8n, employee: { companyId: 1n },
    });
    decisionTransaction.lockBalance.mockResolvedValue({ entitled: days, used: 0 });

    await service.approve(actor, 4n);
    expect(decisionTransaction.addUsedDays).toHaveBeenCalledWith(8n, 3n, 2026, days);
  });

  it("reads the approval balance for the request start year", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, startDate: new Date("2027-01-03T00:00:00Z"),
      employeeId: 8n, employee: { companyId: 1n },
    });

    await service.approve(actor, 4n);

    expect(decisionTransaction.lockBalance).toHaveBeenCalledWith(8n, 3n, 2027);
    expect(decisionTransaction.addUsedDays).toHaveBeenCalledWith(8n, 3n, 2027, 2);
  });

  it("rejects a request without changing its balance", async () => {
    const result = await service.reject(actor, 4n, "Not approved");
    expect(result.status).toBe("REJECTED");
    expect(decisionTransaction.lockBalance).not.toHaveBeenCalled();
    expect(decisionTransaction.addUsedDays).not.toHaveBeenCalled();
    expect(decisionTransaction.markDecided).toHaveBeenCalledWith(4n, "REJECTED", 9n);
  });

  it.each([
    ["employee", actor],
    ["admin", { ...actor, roles: ["admin"] }],
  ])("forbids self-approval for %s", async (_role, decidingActor) => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 7n, employee: { companyId: 1n },
    });
    await expect(service.approve(decidingActor, 4n)).rejects.toBeInstanceOf(ForbiddenException);
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("forbids a manager from approving their own request", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 7n, employee: { companyId: 1n },
    });

    await expect(service.approve({ ...actor, roles: ["manager"] }, 4n))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("rejects decisions for requests that are no longer pending", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 8n, status: "APPROVED", employee: { companyId: 1n },
    });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ConflictException);
    expect(decisionTransaction.lockBalance).not.toHaveBeenCalled();
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("forbids decisions outside the caller's data scope", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [7n] });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ForbiddenException);
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("returns not found for a request from another company", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 8n, employee: { companyId: 2n },
    });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(NotFoundException);
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("rejects approval when the balance is insufficient", async () => {
    decisionTransaction.lockBalance.mockResolvedValue({ entitled: 2, used: 1 });
    await expect(service.approve(actor, 4n)).rejects.toBeInstanceOf(ConflictException);
    expect(decisionTransaction.addUsedDays).not.toHaveBeenCalled();
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it("cancels the owner's pending request without changing the balance", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 7n, employee: { companyId: 1n },
    });
    const result = await service.cancel(actor, 4n);
    expect(result.status).toBe("CANCELLED");
    expect(decisionTransaction.markCancelled).toHaveBeenCalledWith(4n);
    expect(decisionTransaction.lockBalance).not.toHaveBeenCalled();
    expect(decisionTransaction.addUsedDays).not.toHaveBeenCalled();
    expect(decisionTransaction.markDecided).not.toHaveBeenCalled();
  });

  it.each([
    ["employee", actor],
    ["admin", { ...actor, roles: ["admin"] }],
  ])("forbids non-owner cancellation for %s", async (_role, decidingActor) => {
    await expect(service.cancel(decidingActor, 4n)).rejects.toBeInstanceOf(ForbiddenException);
    expect(decisionTransaction.markCancelled).not.toHaveBeenCalled();
  });

  it("rejects cancellation for non-pending requests", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, status: "APPROVED", employee: { companyId: 1n },
    });
    await expect(service.cancel(actor, 4n)).rejects.toThrow("Only pending requests can be cancelled");
    expect(decisionTransaction.markCancelled).not.toHaveBeenCalled();
  });

  it("returns not found when cancelling a request from another company", async () => {
    decisionTransaction.lockRequest.mockResolvedValue({
      ...record, employeeId: 7n, employee: { companyId: 2n },
    });
    await expect(service.cancel(actor, 4n)).rejects.toBeInstanceOf(NotFoundException);
    expect(decisionTransaction.markCancelled).not.toHaveBeenCalled();
  });

});
