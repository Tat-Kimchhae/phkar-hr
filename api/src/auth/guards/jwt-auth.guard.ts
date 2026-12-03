import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { JwtPayload } from "../../common/types/jwt.types.js";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const [type, token] = req.headers.authorization?.split(" ") ?? [];
    if (type !== "Bearer" || !token) throw new UnauthorizedException();

    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET,
      });
      if (
        typeof payload.sub !== "string" ||
        !Array.isArray(payload.roles) ||
        !payload.roles.every((role) => typeof role === "string")
      ) {
        throw new UnauthorizedException();
      }
      req.user = { id: payload.sub, roles: payload.roles };
    } catch {
      throw new UnauthorizedException();
    }
    return true;
  }
}
