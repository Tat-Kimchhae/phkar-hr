// This service deliberately uses PrismaService directly instead of a repository.
import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { DepartmentFilterDto } from "./dto/department-filter.dto.js";
import { DepartmentDto } from "./dto/department.dto.js";
import { assertBranch, assertNoParentLoop, assertParent, serialize, unique } from "./department-rules.js";

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersContract,
  ) {}

  private async companyId(user: JwtUser): Promise<bigint> {
    const scope = await this.users.findScopeContextByUserId(BigInt(user.id));
    if (!scope) throw new ForbiddenException();
    return scope.companyId;
  }

  async list(user: JwtUser, filter: DepartmentFilterDto) {
    const companyId = await this.companyId(user);
    const branchId = filter.branchId === undefined ? undefined : BigInt(filter.branchId);
    return serialize(
      await this.prisma.department.findMany({
        where: {
          branch: { companyId },
          ...(branchId === undefined ? {} : { branchId }),
        },
        orderBy: { name: "asc" },
      }),
    );
  }

  async get(user: JwtUser, id: bigint) {
    const companyId = await this.companyId(user);
    const department = await this.prisma.department.findFirst({
      where: { id, branch: { companyId } },
    });
    if (!department) throw new NotFoundException("Department not found");
    return serialize(department);
  }

  async create(user: JwtUser, dto: DepartmentDto) {
    const companyId = await this.companyId(user);
    const branchId = BigInt(dto.branchId);
    const parentId = dto.parentId ? BigInt(dto.parentId) : null;
    await assertBranch(this.prisma, companyId, branchId);
    if (parentId !== null) await assertParent(this.prisma, companyId, branchId, parentId);
    return serialize(
      await unique(() => this.prisma.department.create({ data: { branchId, parentId, name: dto.name } })),
    );
  }

  async update(user: JwtUser, id: bigint, dto: DepartmentDto) {
    const companyId = await this.companyId(user);
    const existing = await this.prisma.department.findFirst({
      where: { id, branch: { companyId } },
      select: { id: true, branchId: true },
    });
    if (!existing) throw new NotFoundException("Department not found");

    const branchId = BigInt(dto.branchId);
    const parentId = dto.parentId ? BigInt(dto.parentId) : null;

    if (branchId !== existing.branchId) {
      const children = await this.prisma.department.count({ where: { parentId: id } });
      if (children) throw new ConflictException("Move child departments first");
    }

    await assertBranch(this.prisma, companyId, branchId);
    if (parentId !== null) {
      if (parentId === id) throw new ConflictException("A department cannot parent itself");
      await assertParent(this.prisma, companyId, branchId, parentId);
      await assertNoParentLoop(this.prisma, companyId, id, parentId);
    }
    const result = await unique(() =>
      this.prisma.department.updateMany({
        where: { id, branch: { companyId } },
        data: { branchId, parentId, name: dto.name },
      }),
    );
    if (!result.count) throw new NotFoundException("Department not found");
    return this.get(user, id);
  }

  async delete(user: JwtUser, id: bigint): Promise<void> {
    const companyId = await this.companyId(user);
    const department = await this.prisma.department.findFirst({
      where: { id, branch: { companyId } },
      select: { id: true },
    });
    if (!department) throw new NotFoundException("Department not found");
    const relation = { departmentId: id, department: { branch: { companyId } } };
    const [children, employees, positions] = await Promise.all([
      this.prisma.department.count({ where: { parentId: id, branch: { companyId } } }),
      this.prisma.employee.count({ where: { departmentId: id, companyId } }),
      this.prisma.position.count({ where: relation }),
    ]);
    if (children || employees || positions) {
      throw new ConflictException("Department has child departments, employees, or positions");
    }
    await this.prisma.department.deleteMany({ where: { id, branch: { companyId } } });
  }
}
