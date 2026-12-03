import { Injectable } from "@nestjs/common";
import { DataScope } from "../data-scope.types.js";
import { ScopeContext, ScopeStrategy } from "./scope-strategy.js";

@Injectable()
export class AllScopeStrategy implements ScopeStrategy {
  async resolve(context: ScopeContext): Promise<DataScope> {
    return { kind: "all", companyId: context.companyId };
  }
}
