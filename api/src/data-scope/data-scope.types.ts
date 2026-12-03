export type DataScope =
  | { kind: "all"; companyId: bigint }
  | { kind: "team"; employeeIds: bigint[] }
  | { kind: "self"; employeeIds: bigint[] };

export function scopeIncludesEmployee(
  scope: DataScope,
  employeeId: bigint,
): boolean {
  if (scope.kind === "all") return true;
  return scope.employeeIds.includes(employeeId);
}
