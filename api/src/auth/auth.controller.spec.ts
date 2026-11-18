import { Test, TestingModule } from "@nestjs/testing";
import { AuthController } from "./auth.controller.js";
import { AuthService } from "./auth.service.js";

describe("AuthController", () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    login: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);

    jest.clearAllMocks();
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
});
