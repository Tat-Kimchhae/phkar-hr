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
import { BranchDto } from "./dto/branch.dto.js";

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
export class BranchesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersContract,
  ) {}

  private async companyId(user: JwtUser): Promise<bigint> {
    const scope = await this.users.findScopeContextByUserId(BigInt(user.id));
    if (!scope) throw new ForbiddenException();
    return scope.companyId;
  }

  async list(user: JwtUser) {
    const companyId = await this.companyId(user);
    return serialize(
      await this.prisma.branch.findMany({
        where: { companyId },
        orderBy: { name: "asc" },
      }),
    );
  }

  async get(user: JwtUser, id: bigint) {
    const companyId = await this.companyId(user);
    const branch = await this.prisma.branch.findFirst({ where: { id, companyId } });
    if (!branch) throw new NotFoundException("Branch not found");
    return serialize(branch);
  }

  async create(user: JwtUser, dto: BranchDto) {
    const companyId = await this.companyId(user);
    return serialize(
      await unique(() => this.prisma.branch.create({ data: { ...dto, companyId } })),
    );
  }

  async update(user: JwtUser, id: bigint, dto: BranchDto) {
    const companyId = await this.companyId(user);
    const result = await unique(() =>
      this.prisma.branch.updateMany({ where: { id, companyId }, data: dto }),
    );
    if (!result.count) throw new NotFoundException("Branch not found");
    const branch = await this.prisma.branch.findFirst({ where: { id, companyId } });
    if (!branch) throw new NotFoundException("Branch not found");
    return serialize(branch);
  }

  async delete(user: JwtUser, id: bigint): Promise<void> {
    const companyId = await this.companyId(user);
    const branch = await this.prisma.branch.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (!branch) throw new NotFoundException("Branch not found");
    const [departments, employees] = await Promise.all([
      this.prisma.department.count({ where: { branchId: id, branch: { companyId } } }),
      this.prisma.employee.count({ where: { branchId: id, companyId } }),
    ]);
    if (departments || employees) {
      throw new ConflictException("Branch has departments or employees");
    }
    await this.prisma.branch.deleteMany({ where: { id, companyId } });
  }
}
