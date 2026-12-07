import { ForbiddenException, NotFoundException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DataScopeService } from "../../data-scope/data-scope.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveRequestsContract } from "../contracts/leave-requests.contract.js";
import { LeaveRequestQueryDto } from "./dto/leave-request-query.dto.js";
import { LeaveRequestsService } from "./leave-requests.service.js";

describe("LeaveRequestsService scope", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const requests = { transaction: fn(), list: fn(), listMine: fn(), findById: fn() };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["employee"] };
  const record = {
    id: 4n, employeeId: 7n, leaveTypeId: 3n,
    startDate: new Date("2026-03-06"), endDate: new Date("2026-03-09"),
    days: 2, reason: null, attachmentPath: null, status: "PENDING",
    createdAt: new Date("2026-03-01"), leaveType: { id: 3n, name: "Annual" },
  };
  let service: LeaveRequestsService;

  beforeEach(() => {
    jest.resetAllMocks();
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
    requests.list.mockResolvedValue({ requests: [], total: 0 });
    service = new LeaveRequestsService(
      requests as unknown as LeaveRequestsContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
  });

  it.each([
    ["all", { kind: "all", companyId: 1n }, { companyId: 1n, employeeId: 2n }],
    ["team", { kind: "team", employeeIds: [2n, 3n] }, { companyId: 1n, employeeIds: [2n] }],
    ["self", { kind: "self", employeeIds: [7n] }, { companyId: 1n, employeeIds: [] }],
  ])("restricts list queries for %s scope", async (_name, scope, expected) => {
    dataScope.resolve.mockResolvedValue(scope);
    const filter = Object.assign(new LeaveRequestQueryDto(), { employeeId: "2" });
    await service.list(actor, filter);
    expect(requests.list).toHaveBeenCalledWith({ ...expected, page: 1, limit: 20 });
  });

  it("forbids detail outside scope and returns 404 for another company", async () => {
    requests.findById.mockResolvedValue({ ...record, employee: { companyId: 1n } });
    dataScope.resolve.mockResolvedValue({ kind: "self", employeeIds: [8n] });
    await expect(service.get(actor, 4n)).rejects.toBeInstanceOf(ForbiddenException);
    requests.findById.mockResolvedValue({ ...record, employee: { companyId: 2n } });
    await expect(service.get(actor, 4n)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("forbids callers without an employee context", async () => {
    users.findScopeContextByUserId.mockResolvedValue(null);
    await expect(service.mine(actor, new LeaveRequestQueryDto())).rejects.toBeInstanceOf(ForbiddenException);
    expect(requests.listMine).not.toHaveBeenCalled();
  });
});
