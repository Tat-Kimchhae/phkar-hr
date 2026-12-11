import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AuthService } from "./auth.service.js";
import { LoginDto } from "./dto/login.dto.js";
import { RefreshDto } from "./dto/refresh.dto.js";
import { ChangePasswordDto } from "./dto/change-password.dto.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { JwtUser } from "../common/types/jwt.types.js";
import { AllowMustChangePassword } from "./decorators/allow-must-change-password.decorator.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post("refresh")
  @HttpCode(200)
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @AllowMustChangePassword()
  @ApiBearerAuth()
  me(@Req() req: { user: JwtUser }) {
    return this.authService.me(BigInt(req.user.id));
  }

  @Post("logout")
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  @AllowMustChangePassword()
  @ApiBearerAuth()
  async logout(
    @Req() req: { user: JwtUser },
    @Body() dto: RefreshDto,
  ): Promise<void> {
    await this.authService.logout(BigInt(req.user.id), dto.refreshToken);
  }

  @Post("change-password")
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  @AllowMustChangePassword()
  @ApiBearerAuth()
  async changePassword(
    @Req() req: { user: JwtUser },
    @Body() dto: ChangePasswordDto,
  ): Promise<void> {
    await this.authService.changePassword(
      BigInt(req.user.id),
      dto.currentPassword,
      dto.newPassword,
    );
  }
}
