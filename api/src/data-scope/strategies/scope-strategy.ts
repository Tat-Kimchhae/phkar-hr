import { DataScope } from "../data-scope.types.js";

export interface ScopeContext {
  employeeId: bigint;
  companyId: bigint;
}

export interface ScopeStrategy {
  resolve(context: ScopeContext): Promise<DataScope>;
}
