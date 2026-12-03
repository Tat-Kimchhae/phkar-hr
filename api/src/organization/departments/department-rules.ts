import {
  ConflictException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service.js";

export function serialize<T>(value: T): T {
  if (typeof value === "bigint") return value.toString() as T;
  if (Array.isArray(value)) return value.map(serialize) as T;
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, serialize(item)]),
    ) as T;
  }
  return value;
}

export async function unique<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      throw new ConflictException("A record with these values already exists");
    }
    throw error;
  }
}

export async function assertBranch(
  prisma: PrismaService,
  companyId: bigint,
  branchId: bigint,
): Promise<void> {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, companyId },
    select: { id: true },
  });
  if (!branch) throw new NotFoundException("Branch not found");
}

export async function assertParent(
  prisma: PrismaService,
  companyId: bigint,
  branchId: bigint,
  parentId: bigint,
): Promise<void> {
  const parent = await prisma.department.findFirst({
    where: { id: parentId, branchId, branch: { companyId } },
    select: { id: true },
  });
  if (!parent) throw new NotFoundException("Parent department not found");
}
 
export async function assertNoParentLoop(
  prisma: PrismaService,
  companyId: bigint,
  departmentId: bigint,
  parentId: bigint,
): Promise<void> {
  const visited = new Set<bigint>();
  let currentId: bigint | null = parentId;
  while (currentId !== null && !visited.has(currentId)) {
    if (currentId === departmentId) {
      throw new ConflictException("Department parent would create a loop");
    }
    visited.add(currentId);
    const current: { parentId: bigint | null } | null =
      await prisma.department.findFirst({
        where: { id: currentId, branch: { companyId } },
        select: { parentId: true },
      });
    currentId = current?.parentId ?? null;
  }
}
