import { ForbiddenException, Injectable } from "@nestjs/common";
import { JwtUser } from "../../common/types/jwt.types.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveBalancesContract } from "../contracts/leave-balances.contract.js";

@Injectable()
export class LeaveBalancesService {
  constructor(
    private readonly balances: LeaveBalancesContract,
    private readonly users: UsersContract,
  ) {}

  async mine(actor: JwtUser, year: number) {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    const balances = await this.balances.getBalances(context.employeeId, context.companyId, year);
    return balances.map((balance) => ({
      leaveTypeId: balance.leaveType.id.toString(),
      leaveType: balance.leaveType.name,
      entitled: balance.entitled,
      used: balance.used,
      pending: balance.pending,
      available: balance.entitled - balance.used - balance.pending,
    }));
  }
}
