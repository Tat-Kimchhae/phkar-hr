import { ForbiddenException } from "@nestjs/common";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveBalancesContract } from "../contracts/leave-balances.contract.js";
import { LeaveBalancesService } from "./leave-balances.service.js";

describe("LeaveBalancesService", () => {
  const fn = () => jest.fn<(...args: any[]) => any>();
  const balances = { getBalances: fn() };
  const users = { findScopeContextByUserId: fn() };
  const actor = { id: "9", roles: ["employee"] };
  let service: LeaveBalancesService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new LeaveBalancesService(
      balances as unknown as LeaveBalancesContract,
      users as unknown as UsersContract,
    );
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
  });

  it("loads lazy balances and computes availability after pending requests", async () => {
    balances.getBalances.mockResolvedValue([{
      leaveType: { id: 3n, name: "Annual" }, entitled: 12, used: 2, pending: 3,
    }]);
    await expect(service.mine(actor, 2026)).resolves.toEqual([{
      leaveTypeId: "3", leaveType: "Annual", entitled: 12, used: 2, pending: 3, available: 7,
    }]);
    expect(balances.getBalances).toHaveBeenCalledWith(7n, 1n, 2026);
  });

  it("forbids users without an employee context", async () => {
    users.findScopeContextByUserId.mockResolvedValue(null);
    await expect(service.mine(actor, 2026)).rejects.toBeInstanceOf(ForbiddenException);
    expect(balances.getBalances).not.toHaveBeenCalled();
  });
});
