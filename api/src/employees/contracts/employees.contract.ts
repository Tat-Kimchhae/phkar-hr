export abstract class EmployeesContract {
  abstract findDirectReportIds(managerEmployeeId: bigint): Promise<bigint[]>;
}
