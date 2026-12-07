import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { Roles } from "../../users/decorators/roles.decorator.js";
import { ParseBigIntPipe } from "../../users/pipes/parse-bigint.pipe.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { BranchDto } from "./dto/branch.dto.js";
import { BranchesService } from "./branches.service.js";

@ApiTags("organization branches")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("organization/branches")
export class BranchesController {
  constructor(private readonly branches: BranchesService) {}

  @Get()
  @ApiOkResponse({ description: "Company branches" })
  list(@Req() req: { user: JwtUser }) {
    return this.branches.list(req.user);
  }

  @Get(":id")
  get(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.branches.get(req.user, id);
  }

  @Post()
  @Roles("admin", "hr")
  create(@Req() req: { user: JwtUser }, @Body() dto: BranchDto) {
    return this.branches.create(req.user, dto);
  }

  @Put(":id")
  @Roles("admin", "hr")
  update(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: BranchDto,
  ) {
    return this.branches.update(req.user, id, dto);
  }

  @Delete(":id")
  @Roles("admin", "hr")
  @HttpCode(204)
  @ApiNoContentResponse()
  delete(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.branches.delete(req.user, id);
  }
}
