import { ForbiddenException, Injectable } from "@nestjs/common";
import { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import { AllScopeStrategy } from "./strategies/all-scope.strategy.js";
import { ScopeStrategy } from "./strategies/scope-strategy.js";
import { SelfScopeStrategy } from "./strategies/self-scope.strategy.js";
import { TeamScopeStrategy } from "./strategies/team-scope.strategy.js";
import { DataScope } from "./data-scope.types.js";

@Injectable()
export class DataScopeService {
  constructor(
    private readonly usersRepo: UsersContract,
    private readonly allScope: AllScopeStrategy,
    private readonly teamScope: TeamScopeStrategy,
    private readonly selfScope: SelfScopeStrategy,
  ) {}

  async resolve(user: JwtUser): Promise<DataScope> {
    const context = await this.usersRepo.findScopeContextByUserId(BigInt(user.id));
    if (!context) throw new ForbiddenException();

    let strategy: ScopeStrategy;
    if (user.roles.includes("admin") || user.roles.includes("hr")) {
      strategy = this.allScope;
    } else if (user.roles.includes("manager")) {
      strategy = this.teamScope;
    } else {
      strategy = this.selfScope;
    }

    return strategy.resolve(context);
  }
}
