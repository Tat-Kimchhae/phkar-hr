import { Injectable } from "@nestjs/common";
import { DataScope } from "../data-scope.types.js";
import { ScopeContext, ScopeStrategy } from "./scope-strategy.js";

@Injectable()
export class SelfScopeStrategy implements ScopeStrategy {
  async resolve(context: ScopeContext): Promise<DataScope> {
    return { kind: "self", employeeIds: [context.employeeId] };
  }
}
