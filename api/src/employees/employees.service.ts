import { randomBytes } from "node:crypto";
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { scopeIncludesEmployee } from "../data-scope/data-scope.types.js";
import { JwtUser } from "../common/types/jwt.types.js";
import { UsersContract } from "../users/contracts/users.contract.js";
import {
  EmployeeListQuery,
  EmployeesContract,
} from "./contracts/employees.contract.js";
import { EmployeeDto } from "./dto/employee.dto.js";
import { EmployeeFilterDto } from "./dto/employee-filter.dto.js";
import { TerminateEmployeeDto } from "./dto/terminate-employee.dto.js";
import { assertRelations, isUniqueConstraintError } from "./employee-rules.js";
import { serialize, toEmployeeData } from "./employee-mappers.js";

@Injectable()
export class EmployeesService {
  constructor(
    private readonly employees: EmployeesContract,
    private readonly users: UsersContract,
    private readonly dataScope: DataScopeService,
  ) {}

  async list(actor: JwtUser, filter: EmployeeFilterDto) {
    const scope = await this.dataScope.resolve(actor);
    const companyId = scope.kind === "all" ? scope.companyId : await this.companyId(actor);
    const query: EmployeeListQuery = {
      companyId,
      ...(scope.kind === "all" ? {} : { employeeIds: scope.employeeIds }),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.branchId ? { branchId: BigInt(filter.branchId) } : {}),
      ...(filter.departmentId ? { departmentId: BigInt(filter.departmentId) } : {}),
      ...(filter.search ? { search: filter.search } : {}),
      page: filter.page,
      limit: filter.limit,
    };
    const result = await this.employees.list(query);
    return serialize({ ...result, page: filter.page, limit: filter.limit });
  }

  async get(actor: JwtUser, id: bigint) {
    const employee = await this.employees.findById(id);
    if (!employee) throw new NotFoundException("Employee not found");
    const scope = await this.dataScope.resolve(actor);
    if (!scopeIncludesEmployee(scope, employee.id)) throw new ForbiddenException();
    const companyId = scope.kind === "all" ? scope.companyId : await this.companyId(actor);
    if (employee.companyId !== companyId) throw new NotFoundException("Employee not found");
    return serialize(employee);
  }

  async create(actor: JwtUser, dto: EmployeeDto) {
    const companyId = await this.companyId(actor);
    const data = toEmployeeData(dto);
    await assertRelations(this.employees, companyId, data);
    const temporaryPassword = randomBytes(9).toString("base64url");
    const password = await bcrypt.hash(temporaryPassword, 12);
    try {
      const employee = await this.employees.createWithAccount(
        { ...data, companyId },
        { email: dto.email, password, isActive: true, mustChangePassword: true },
      );
      return { ...serialize(employee), temporaryPassword };
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException("Employee number or email already exists");
      }
      throw error;
    }
  }

  async update(actor: JwtUser, id: bigint, dto: EmployeeDto) {
    const companyId = await this.companyId(actor);
    const existing = await this.employees.findById(id);
    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundException("Employee not found");
    }
    const data = toEmployeeData(dto);
    await assertRelations(this.employees, companyId, data, id);
    try {
      const employee = await this.employees.updateEmployee(id, companyId, data);
      if (!employee) throw new NotFoundException("Employee not found");
      return serialize(employee);
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException("Employee number or email already exists");
      }
      throw error;
    }
  }

  async terminate(actor: JwtUser, id: bigint, dto: TerminateEmployeeDto) {
    const companyId = await this.companyId(actor);
    const employee = await this.employees.terminate(
      id,
      companyId,
      new Date(dto.terminationDate),
      dto.terminationReason,
    );
    if (!employee) throw new NotFoundException("Employee not found");
    return serialize(employee);
  }

  private async companyId(actor: JwtUser): Promise<bigint> {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    return context.companyId;
  }
}
