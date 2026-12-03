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
import { UpdateCompanyDto } from "./dto/update-company.dto.js";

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

@Injectable()
export class CompanyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersContract,
  ) {}

  private async companyId(user: JwtUser): Promise<bigint> {
    const scope = await this.users.findScopeContextByUserId(BigInt(user.id));
    if (!scope) throw new ForbiddenException();
    return scope.companyId;
  }

  async get(user: JwtUser) {
    const companyId = await this.companyId(user);
    const company = await this.prisma.company.findFirst({
      where: { id: companyId },
    });
    if (!company) throw new NotFoundException("Company not found");
    return serialize(company);
  }

  async update(user: JwtUser, dto: UpdateCompanyDto) {
    const companyId = await this.companyId(user);
    try {
      const result = await this.prisma.company.updateMany({
        where: { id: companyId },
        data: dto,
      });
      if (!result.count) throw new NotFoundException("Company not found");
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
        throw new ConflictException("A record with these values already exists");
      }
      throw error;
    }
    const company = await this.prisma.company.findFirst({
      where: { id: companyId },
    });
    if (!company) throw new NotFoundException("Company not found");
    return serialize(company);
  }
}
