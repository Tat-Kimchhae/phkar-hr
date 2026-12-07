import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { JwtUser } from "../../common/types/jwt.types.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { UsersContract } from "../../users/contracts/users.contract.js";
import { LeaveTypeDto } from "./dto/leave-type.dto.js";

function serialize(type: {
  id: bigint; companyId: bigint; name: string; daysPerYear: unknown;
  isPaid: boolean; carryOver: boolean; requiresAttachment: boolean; maxDaysPerRequest: unknown;
}) {
  return {
    id: type.id.toString(), name: type.name, daysPerYear: Number(type.daysPerYear),
    isPaid: type.isPaid, carryOver: type.carryOver,
    requiresAttachment: type.requiresAttachment,
    maxDaysPerRequest: type.maxDaysPerRequest === null ? null : Number(type.maxDaysPerRequest),
  };
}

@Injectable()
export class LeaveTypesService {
  constructor(private readonly prisma: PrismaService, private readonly users: UsersContract) {}

  async list(actor: JwtUser) {
    const companyId = await this.companyId(actor);
    const types = await this.prisma.leaveType.findMany({ where: { companyId }, orderBy: { name: "asc" } });
    return types.map(serialize);
  }

  async create(actor: JwtUser, dto: LeaveTypeDto) {
    const companyId = await this.companyId(actor);
    try {
      return serialize(await this.prisma.leaveType.create({
        data: { ...dto, companyId },
      }));
    } catch (error) {
      if (this.isUniqueError(error)) throw new ConflictException("Leave type name already exists");
      throw error;
    }
  }

  async update(actor: JwtUser, id: bigint, dto: LeaveTypeDto) {
    const companyId = await this.companyId(actor);
    try {
      const result = await this.prisma.leaveType.updateMany({
        where: { id, companyId }, data: { ...dto },
      });
      if (!result.count) throw new NotFoundException("Leave type not found");
      const type = await this.prisma.leaveType.findFirst({ where: { id, companyId } });
      if (!type) throw new NotFoundException("Leave type not found");
      return serialize(type);
    } catch (error) {
      if (this.isUniqueError(error)) throw new ConflictException("Leave type name already exists");
      throw error;
    }
  }

  private async companyId(actor: JwtUser): Promise<bigint> {
    const context = await this.users.findScopeContextByUserId(BigInt(actor.id));
    if (!context) throw new ForbiddenException();
    return context.companyId;
  }

  private isUniqueError(error: unknown): boolean {
    return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
  }
}
