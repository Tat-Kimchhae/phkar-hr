import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../common/types/jwt.types.js";
import { Roles } from "../users/decorators/roles.decorator.js";
import { RolesGuard } from "../users/guards/roles.guard.js";
import { ParseBigIntPipe } from "../users/pipes/parse-bigint.pipe.js";
import { EmployeeDto } from "./dto/employee.dto.js";
import { EmployeeFilterDto } from "./dto/employee-filter.dto.js";
import { TerminateEmployeeDto } from "./dto/terminate-employee.dto.js";
import { EmployeesService } from "./employees.service.js";

@ApiTags("employees")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("employees")
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  @ApiOkResponse({ description: "Employees filtered by the caller's data scope" })
  list(@Req() req: { user: JwtUser }, @Query() filter: EmployeeFilterDto) {
    return this.employees.list(req.user, filter);
  }

  @Get(":id")
  get(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
  ) {
    return this.employees.get(req.user, id);
  }

  @Post()
  @Roles("admin", "hr")
  @ApiCreatedResponse({ description: "Employee and account created" })
  create(@Req() req: { user: JwtUser }, @Body() dto: EmployeeDto) {
    return this.employees.create(req.user, dto);
  }

  @Put(":id")
  @Roles("admin", "hr")
  update(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: EmployeeDto,
  ) {
    return this.employees.update(req.user, id, dto);
  }

  @Patch(":id/terminate")
  @Roles("admin", "hr")
  terminate(
    @Req() req: { user: JwtUser },
    @Param("id", ParseBigIntPipe) id: bigint,
    @Body() dto: TerminateEmployeeDto,
  ) {
    return this.employees.terminate(req.user, id, dto);
  }
}
