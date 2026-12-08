import { BadRequestException, ConflictException, ForbiddenException } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { UsersContract } from "../users/contracts/users.contract.js";
import { DataScopeService } from "../data-scope/data-scope.service.js";
import { AttendanceContract } from "./contracts/attendance.contract.js";
import { CheckInDto } from "./dto/check-in.dto.js";
import { AttendanceService } from "./attendance.service.js";

describe("AttendanceService", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  const fn = () => jest.fn<(...args: any[]) => any>();
  const attendance = {
    list: fn(),
    listMine: fn(),
    findBranchLocations: fn(),
    findLog: fn(),
    createCheckIn: fn(),
    setCheckOut: fn(),
    findAttendanceSettings: fn(),
    findDayContext: fn(),
    findEmployeesWithoutLog: fn(),
    createSystemLogs: fn(),
  };
  const users = { findScopeContextByUserId: fn() };
  const dataScope = { resolve: fn() };
  const actor = { id: "9", roles: ["employee"] };
  const dto: CheckInDto = {
    latitude: 11.5564,
    longitude: 104.9282,
    accuracyM: 10,
    method: "WEB",
  };
  const location = {
    id: 2n,
    name: "Main office",
    latitude: 11.5564,
    longitude: 104.9282,
    radiusM: 100,
  };
  const record = {
    id: 4n,
    employeeId: 7n,
    locationId: 2n,
    workDate: new Date("2026-12-07T00:00:00Z"),
    checkIn: new Date("2026-12-07T01:00:00Z"),
    checkOut: null,
    status: "PRESENT" as const,
    method: "WEB" as const,
    gpsAccuracyM: 10,
  };
  let service: AttendanceService;

  beforeEach(() => {
    jest.resetAllMocks();
    users.findScopeContextByUserId.mockResolvedValue({ employeeId: 7n, companyId: 1n });
    dataScope.resolve.mockResolvedValue({ kind: "self", employeeIds: [7n] });
    attendance.list.mockResolvedValue({ logs: [], total: 0 });
    attendance.listMine.mockResolvedValue({ logs: [], total: 0 });
    attendance.findBranchLocations.mockResolvedValue([location]);
    attendance.createCheckIn.mockResolvedValue(record);
    attendance.findLog.mockResolvedValue(record);
    attendance.findAttendanceSettings.mockResolvedValue(null);
    attendance.findDayContext.mockResolvedValue({
      workWeek: ["MON", "TUE", "WED", "THU", "FRI"],
      holidayDates: [],
    });
    attendance.findEmployeesWithoutLog.mockResolvedValue([]);
    attendance.createSystemLogs.mockResolvedValue(0);
    attendance.setCheckOut.mockResolvedValue({
      ...record,
      checkOut: new Date("2026-12-07T10:00:00Z"),
    });
    service = new AttendanceService(
      attendance as unknown as AttendanceContract,
      users as unknown as UsersContract,
      dataScope as unknown as DataScopeService,
    );
  });

  it("checks in and serializes the record", async () => {
    const result = await service.checkIn(actor, dto);
    expect(attendance.createCheckIn).toHaveBeenCalledWith(expect.objectContaining({
      employeeId: 7n,
      locationId: 2n,
      lat: dto.latitude,
      lng: dto.longitude,
      accuracyM: 10,
      method: "WEB",
      status: "PRESENT",
    }));
    expect(result.id).toBe("4");
    expect(result.employeeId).toBe("7");
    expect(result.locationId).toBe("2");
    expect(result.gpsAccuracyM).toBe(10);
  });

  it("marks a late check-in based on company settings", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-07T01:16:00Z"));
    attendance.findAttendanceSettings.mockResolvedValue({ startMinutes: 480, graceMinutes: 15 });
    await service.checkIn(actor, dto);
    expect(attendance.createCheckIn).toHaveBeenCalledWith(expect.objectContaining({ status: "LATE" }));
    jest.useRealTimers();
  });

  it("marks an on-time check-in as present", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-07T01:15:00Z"));
    attendance.findAttendanceSettings.mockResolvedValue({ startMinutes: 480, graceMinutes: 15 });
    await service.checkIn(actor, dto);
    expect(attendance.createCheckIn).toHaveBeenCalledWith(expect.objectContaining({ status: "PRESENT" }));
    jest.useRealTimers();
  });

  it("defaults check-in status to present without a settings row", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-07T03:00:00Z"));
    attendance.findAttendanceSettings.mockResolvedValue(null);
    await service.checkIn(actor, dto);
    expect(attendance.createCheckIn).toHaveBeenCalledWith(expect.objectContaining({ status: "PRESENT" }));
    jest.useRealTimers();
  });

  it("rejects mock locations", async () => {
    await expect(service.checkIn(actor, { ...dto, isMockLocation: true }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(attendance.findBranchLocations).not.toHaveBeenCalled();
  });

  it("rejects low accuracy and accepts the 50 meter threshold", async () => {
    await expect(service.checkIn(actor, { ...dto, accuracyM: 51 }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(attendance.findBranchLocations).not.toHaveBeenCalled();
    await expect(service.checkIn(actor, { ...dto, accuracyM: 50 })).resolves.toMatchObject({
      id: "4",
    });
  });

  it("requires a configured branch location and rejects outside coordinates", async () => {
    attendance.findBranchLocations.mockResolvedValue([]);
    await expect(service.checkIn(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    attendance.findBranchLocations.mockResolvedValue([{
      ...location,
      latitude: 0,
      longitude: 0,
      radiusM: 10,
    }]);
    await expect(service.checkIn(actor, dto)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("saves the nearest containing branch location on check-in", async () => {
    attendance.findBranchLocations.mockResolvedValue([
      { ...location, id: 1n, latitude: 11.5566 },
      { ...location, id: 3n },
    ]);

    await service.checkIn(actor, dto);

    expect(attendance.createCheckIn).toHaveBeenCalledWith(expect.objectContaining({
      locationId: 3n,
    }));
  });

  it("conflicts when a check-in already exists", async () => {
    attendance.createCheckIn.mockResolvedValue(null);
    await expect(service.checkIn(actor, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it("checks out and serializes the updated record", async () => {
    const result = await service.checkOut(actor, dto);
    expect(attendance.findLog).toHaveBeenCalledWith(7n, expect.any(Date));
    expect(attendance.setCheckOut).toHaveBeenCalledWith(4n, expect.objectContaining({
      lat: dto.latitude,
      lng: dto.longitude,
      checkOut: expect.any(Date),
    }));
    expect(result.checkOut).toBe("2026-12-07T10:00:00.000Z");
  });

  it("rejects check-out for mock location, poor accuracy, and outside the geofence", async () => {
    await expect(service.checkOut(actor, { ...dto, isMockLocation: true }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(attendance.findBranchLocations).not.toHaveBeenCalled();

    await expect(service.checkOut(actor, { ...dto, accuracyM: 51 }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(attendance.findBranchLocations).not.toHaveBeenCalled();

    attendance.findBranchLocations.mockResolvedValue([{
      ...location, latitude: 0, longitude: 0, radiusM: 10,
    }]);
    await expect(service.checkOut(actor, dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(attendance.setCheckOut).not.toHaveBeenCalled();
  });

  it("accepts check-out at exactly 50 meters of reported accuracy", async () => {
    await expect(service.checkOut(actor, { ...dto, accuracyM: 50 })).resolves.toMatchObject({
      id: "4",
    });
    expect(attendance.setCheckOut).toHaveBeenCalled();
  });

  it("conflicts if there is no check-in for today", async () => {
    attendance.findLog.mockResolvedValue(null);
    await expect(service.checkOut(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    attendance.findLog.mockResolvedValue({ ...record, checkIn: null });
    await expect(service.checkOut(actor, dto)).rejects.toBeInstanceOf(ConflictException);
  });

  it("conflicts when already checked out", async () => {
    attendance.findLog.mockResolvedValue({ ...record, checkOut: new Date() });
    await expect(service.checkOut(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    expect(attendance.setCheckOut).not.toHaveBeenCalled();
  });

  it("marks no-log employees absent or on leave", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-08T01:00:00Z"));
    attendance.findEmployeesWithoutLog.mockResolvedValue([
      { employeeId: 10n, onLeave: false },
      { employeeId: 11n, onLeave: true },
    ]);
    attendance.createSystemLogs.mockResolvedValue(2);
    await expect(service.markAbsent(actor, new Date("2026-12-07T00:00:00Z"))).resolves.toEqual({
      workDate: "2026-12-07",
      created: 2,
      absent: 1,
      onLeave: 1,
    });
    expect(attendance.findDayContext).toHaveBeenCalledWith(1n, new Date("2026-12-07T00:00:00Z"));
    expect(attendance.createSystemLogs).toHaveBeenCalledWith([
      { employeeId: 10n, workDate: new Date("2026-12-07T00:00:00Z"), status: "ABSENT" },
      { employeeId: 11n, workDate: new Date("2026-12-07T00:00:00Z"), status: "ON_LEAVE" },
    ]);
    jest.useRealTimers();
  });

  it("lists all company attendance for admins and passes employee filters through", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "all", companyId: 1n });
    await service.list(
      { ...actor, roles: ["admin"] },
      { employeeId: "12", page: 2, limit: 10 },
    );
    expect(attendance.list).toHaveBeenCalledWith(expect.objectContaining({
      companyId: 1n,
      employeeId: 12n,
      page: 2,
      limit: 10,
    }));
    expect(attendance.list.mock.calls[0][0]).not.toHaveProperty("employeeIds");
  });

  it("limits manager results to scope and returns empty scope for an outside employee filter", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "team", employeeIds: [7n, 8n] });
    await service.list({ ...actor, roles: ["manager"] }, { page: 1, limit: 20 });
    expect(attendance.list).toHaveBeenLastCalledWith(expect.objectContaining({
      employeeIds: [7n, 8n],
    }));

    await service.list({ ...actor, roles: ["manager"] }, { employeeId: "9", page: 1, limit: 20 });
    expect(attendance.list).toHaveBeenLastCalledWith(expect.objectContaining({
      employeeIds: [],
    }));
  });

  it("limits employee results to their own employee id", async () => {
    dataScope.resolve.mockResolvedValue({ kind: "self", employeeIds: [7n] });
    await service.list(actor, { page: 1, limit: 20 });
    expect(attendance.list).toHaveBeenCalledWith(expect.objectContaining({
      employeeIds: [7n],
    }));
  });

  it("rejects an inverted attendance date range", async () => {
    await expect(service.list(actor, {
      from: "2026-12-08",
      to: "2026-12-07",
      page: 1,
      limit: 20,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(attendance.list).not.toHaveBeenCalled();
  });

  it("converts date bounds to UTC midnight and passes pagination through", async () => {
    await service.list(actor, {
      from: "2026-12-01",
      to: "2026-12-07",
      page: 3,
      limit: 25,
    });
    expect(attendance.list).toHaveBeenCalledWith(expect.objectContaining({
      from: new Date("2026-12-01T00:00:00.000Z"),
      to: new Date("2026-12-07T00:00:00.000Z"),
      page: 3,
      limit: 25,
    }));
  });

  it("lists only the actor's own attendance", async () => {
    await service.mine(actor, {
      from: "2026-12-01",
      to: "2026-12-07",
      page: 2,
      limit: 15,
    });
    expect(attendance.listMine).toHaveBeenCalledWith(7n, expect.objectContaining({
      from: new Date("2026-12-01T00:00:00.000Z"),
      to: new Date("2026-12-07T00:00:00.000Z"),
      page: 2,
      limit: 15,
    }));
  });

  it("skips weekends and holidays without querying employees", async () => {
    await expect(service.markAbsent(actor, new Date("2026-12-05T00:00:00Z")))
      .resolves.toMatchObject({ created: 0, skipped: "Not a working day" });
    expect(attendance.findEmployeesWithoutLog).not.toHaveBeenCalled();

    attendance.findDayContext.mockResolvedValue({
      workWeek: ["MON", "TUE", "WED", "THU", "FRI"],
      holidayDates: [new Date("2026-12-07T00:00:00Z")],
    });
    await expect(service.markAbsent(actor, new Date("2026-12-07T00:00:00Z")))
      .resolves.toMatchObject({ created: 0, skipped: "Not a working day" });
    expect(attendance.findEmployeesWithoutLog).not.toHaveBeenCalled();
  });

  it("rejects today and future dates", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-07T01:00:00Z"));
    await expect(service.markAbsent(actor, new Date("2026-12-07T00:00:00Z")))
      .rejects.toThrow("Only past dates can be marked");
    await expect(service.markAbsent(actor, new Date("2026-12-08T00:00:00Z")))
      .rejects.toThrow("Only past dates can be marked");
    jest.useRealTimers();
  });
});
