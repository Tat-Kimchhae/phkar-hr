import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PrismaService } from "../../prisma/prisma.service.js";
import { PrismaEmployeesRepository } from "./employees.repository.js";

describe("PrismaEmployeesRepository", () => {
  const findMany = jest.fn<(...args: any[]) => any>();
  let repository: PrismaEmployeesRepository;

  beforeEach(() => {
    jest.resetAllMocks();
    repository = new PrismaEmployeesRepository({
      employee: { findMany },
    } as unknown as PrismaService);
  });

  it("returns ids of active direct reports only", async () => {
    findMany.mockResolvedValue([{ id: 2n }, { id: 3n }]);

    await expect(repository.findDirectReportIds(1n)).resolves.toEqual([2n, 3n]);
    expect(findMany).toHaveBeenCalledWith({
      where: { managerId: 1n, status: "ACTIVE" },
      select: { id: true },
    });
  });
});
