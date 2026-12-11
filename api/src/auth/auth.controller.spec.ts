import { Test, TestingModule } from "@nestjs/testing";
import { JwtService } from "@nestjs/jwt";
import { Reflector } from "@nestjs/core";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { ALLOW_MUST_CHANGE_PASSWORD_KEY } from "./decorators/allow-must-change-password.decorator.js";

describe("AuthController", () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    login: jest.fn(),
    refresh: jest.fn(),
    me: jest.fn(),
    logout: jest.fn(),
    changePassword: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
        { provide: JwtAuthGuard, useValue: { canActivate: jest.fn() } },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);

    jest.clearAllMocks();
  });

  describe("AuthController must-change-password metadata", () => {
    it("allows only me, changePassword, and logout", () => {
      const reflector = new Reflector();

      expect(
        reflector.get(ALLOW_MUST_CHANGE_PASSWORD_KEY, AuthController.prototype.me),
      ).toBe(true);
      expect(
        reflector.get(
          ALLOW_MUST_CHANGE_PASSWORD_KEY,
          AuthController.prototype.changePassword,
        ),
      ).toBe(true);
      expect(
        reflector.get(
          ALLOW_MUST_CHANGE_PASSWORD_KEY,
          AuthController.prototype.logout,
        ),
      ).toBe(true);
      expect(
        reflector.get(ALLOW_MUST_CHANGE_PASSWORD_KEY, AuthController.prototype.login),
      ).toBeUndefined();
      expect(
        reflector.get(ALLOW_MUST_CHANGE_PASSWORD_KEY, AuthController.prototype.refresh),
      ).toBeUndefined();
    });
  });

  describe("login", () => {
    it("should call AuthService.login with email and password", async () => {
      const dto = {
        email: "test@example.com",
        password: "password123",
      };

      const expectedResult = {
        accessToken: "access-token",
        refreshToken: "refresh-token",
        mustChangePassword: false,
      };

      mockAuthService.login.mockResolvedValue(expectedResult);

      const result = await controller.login(dto);

      expect(authService.login).toHaveBeenCalledWith(dto.email, dto.password);

      expect(result).toEqual(expectedResult);
    });

    it("should propagate errors from AuthService.login", async () => {
      const dto = {
        email: "test@example.com",
        password: "wrong-password",
      };

      mockAuthService.login.mockRejectedValue(new Error("Invalid credentials"));

      await expect(controller.login(dto)).rejects.toThrow("Invalid credentials");
    });

  });

  describe("refresh", () => {
    it("should pass the refresh token to AuthService.refresh", async () => {
      mockAuthService.refresh.mockResolvedValue({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      const result = await controller.refresh({ refreshToken: "old-token" });

      expect(authService.refresh).toHaveBeenCalledWith("old-token");
      expect(result).toEqual({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });
    });
  });

  describe("me", () => {
    it("passes the authenticated user ID as a bigint to AuthService", async () => {
      const request = { user: { id: "3", roles: ["admin"] } };
      const expectedResult = {
        id: "3",
        email: "test@example.com",
        employeeId: null,
        name: "test@example.com",
        nameKh: null,
        roles: ["admin"],
        mustChangePassword: false,
      };
      mockAuthService.me.mockResolvedValue(expectedResult);

      const result = await controller.me(request);

      expect(authService.me).toHaveBeenCalledWith(3n);
      expect(result).toEqual(expectedResult);
    });
  });

  describe("logout", () => {
    it("should pass the authenticated user and refresh token to AuthService", async () => {
      const request = { user: { id: "3", roles: ["admin"] } };
      const dto = { refreshToken: "refresh-token" };

      await controller.logout(request, dto);

      expect(authService.logout).toHaveBeenCalledWith(3n, "refresh-token");
    });
  });

  describe("changePassword", () => {
    it("passes the authenticated user and password fields to AuthService", async () => {
      const request = { user: { id: "3", roles: ["admin"] } };
      const dto = {
        currentPassword: "old-password",
        newPassword: "new-password",
      };

      await controller.changePassword(request, dto);

      expect(authService.changePassword).toHaveBeenCalledWith(
        3n,
        "old-password",
        "new-password",
      );
    });
  });
});
