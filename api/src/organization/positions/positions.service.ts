// This service deliberately uses PrismaService directly instead of a repository.
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { PositionFilterDto } from "./dto/position-filter.dto.js";
import { PositionDto } from "./dto/position.dto.js";

function serialize<T>(value: T): T {
  if (typeof value === "bigint") return value.toString() as T;
  if (Array.isArray(value)) return value.map(serialize) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serialize(item)]),
    ) as T;
  }
  return value;
}

async function unique<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      throw new ConflictException("A record with these values already exists");
    }
    throw error;
  }
}

@Injectable()
export class PositionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersContract,
  ) {}

  private async companyId(user: JwtUser): Promise<bigint> {
    const scope = await this.users.findScopeContextByUserId(BigInt(user.id));
    if (!scope) throw new ForbiddenException();
    return scope.companyId;
  }

  async list(user: JwtUser, filter: PositionFilterDto) {
    const companyId = await this.companyId(user);
    const departmentId = filter.departmentId === undefined
      ? undefined
      : BigInt(filter.departmentId);
    return serialize(
      await this.prisma.position.findMany({
        where: {
          department: { branch: { companyId } },
          ...(departmentId === undefined ? {} : { departmentId }),
        },
        orderBy: { title: "asc" },
      }),
    );
  }

  async get(user: JwtUser, id: bigint) {
    const companyId = await this.companyId(user);
    const position = await this.prisma.position.findFirst({
      where: { id, department: { branch: { companyId } } },
    });
    if (!position) throw new NotFoundException("Position not found");
    return serialize(position);
  }

  async create(user: JwtUser, dto: PositionDto) {
    const companyId = await this.companyId(user);
    const departmentId = BigInt(dto.departmentId);
    await this.assertDepartment(companyId, departmentId);
    return serialize(await unique(() =>
      this.prisma.position.create({ data: { departmentId, title: dto.title } }),
    ));
  }

  async update(user: JwtUser, id: bigint, dto: PositionDto) {
    const companyId = await this.companyId(user);
    const departmentId = BigInt(dto.departmentId);
    const existing = await this.prisma.position.findFirst({
      where: { id, department: { branch: { companyId } } },
      select: { id: true, departmentId: true },
    });
    if (!existing) throw new NotFoundException("Position not found");
    if (departmentId !== existing.departmentId) {
      const employees = await this.prisma.employee.count({ where: { positionId: id, companyId } });
      if (employees) {
        throw new ConflictException("Position has employees; reassign them first");
      }
    }
    await this.assertDepartment(companyId, departmentId);
    const result = await unique(() => this.prisma.position.updateMany({
      where: { id, department: { branch: { companyId } } },
      data: { departmentId, title: dto.title },
    }));
    if (!result.count) throw new NotFoundException("Position not found");
    return this.get(user, id);
  }

  async delete(user: JwtUser, id: bigint): Promise<void> {
    const companyId = await this.companyId(user);
    const position = await this.prisma.position.findFirst({
      where: { id, department: { branch: { companyId } } },
      select: { id: true },
    });
    if (!position) throw new NotFoundException("Position not found");
    const employees = await this.prisma.employee.count({ where: { positionId: id, companyId } });
    if (employees) throw new ConflictException("Position has employees");
    await this.prisma.position.deleteMany({
      where: { id, department: { branch: { companyId } } },
    });
  }

  private async assertDepartment(companyId: bigint, departmentId: bigint): Promise<void> {
    const department = await this.prisma.department.findFirst({
      where: { id: departmentId, branch: { companyId } },
      select: { id: true },
    });
    if (!department) throw new NotFoundException("Department not found");
  }
}
