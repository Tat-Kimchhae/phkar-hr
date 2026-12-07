import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { Roles } from "../../users/decorators/roles.decorator.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { ParseBigIntPipe } from "../../users/pipes/parse-bigint.pipe.js";
import { PositionFilterDto } from "./dto/position-filter.dto.js";
import { PositionDto } from "./dto/position.dto.js";
import { PositionsService } from "./positions.service.js";

@ApiTags("organization positions")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("organization/positions")
export class PositionsController {
  constructor(private readonly positions: PositionsService) {}

  @Get()
  @ApiQuery({ name: "departmentId", required: false, type: String })
  @ApiOkResponse({ description: "Company positions" })
  list(@Req() req: { user: JwtUser }, @Query() filter: PositionFilterDto) {
    return this.positions.list(req.user, filter);
  }

  @Get(":id")
  get(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.positions.get(req.user, id);
  }

  @Post()
  @Roles("admin", "hr")
  create(@Req() req: { user: JwtUser }, @Body() dto: PositionDto) {
    return this.positions.create(req.user, dto);
  }

  @Put(":id")
  @Roles("admin", "hr")
  update(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: PositionDto,
  ) {
    return this.positions.update(req.user, id, dto);
  }

  @Delete(":id")
  @Roles("admin", "hr")
  @HttpCode(204)
  @ApiNoContentResponse()
  delete(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.positions.delete(req.user, id);
  }
}
