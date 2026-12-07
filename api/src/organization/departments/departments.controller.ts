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
import { DepartmentFilterDto } from "./dto/department-filter.dto.js";
import { DepartmentDto } from "./dto/department.dto.js";
import { DepartmentsService } from "./departments.service.js";

@ApiTags("organization departments")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("organization/departments")
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  @ApiQuery({ name: "branchId", required: false, type: String })
  @ApiOkResponse({ description: "Company departments" })
  list(
    @Req() req: { user: JwtUser },
    @Query() filter: DepartmentFilterDto,
  ) {
    return this.departments.list(req.user, filter);
  }

  @Get(":id")
  get(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.departments.get(req.user, id);
  }

  @Post()
  @Roles("admin", "hr")
  create(@Req() req: { user: JwtUser }, @Body() dto: DepartmentDto) {
    return this.departments.create(req.user, dto);
  }

  @Put(":id")
  @Roles("admin", "hr")
  update(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: DepartmentDto,
  ) {
    return this.departments.update(req.user, id, dto);
  }

  @Delete(":id")
  @Roles("admin", "hr")
  @HttpCode(204)
  @ApiNoContentResponse()
  delete(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.departments.delete(req.user, id);
  }
}
