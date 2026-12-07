import { Body, Controller, Get, Put, Req, UseGuards } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../auth/guards/jwt-auth.guard.js";
import { JwtUser } from "../../common/types/jwt.types.js";
import { Roles } from "../../users/decorators/roles.decorator.js";
import { RolesGuard } from "../../users/guards/roles.guard.js";
import { UpdateCompanyDto } from "./dto/update-company.dto.js";
import { CompanyService } from "./company.service.js";

@ApiTags("organization")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller("organization/company")
export class CompanyController {
  constructor(private readonly company: CompanyService) {}

  @Get()
  @ApiOkResponse({ description: "The caller's company" })
  @ApiNotFoundResponse({ description: "Company not found" })
  get(@Req() req: { user: JwtUser }) {
    return this.company.get(req.user);
  }

  @Put()
  @Roles("admin", "hr")
  @ApiOkResponse({ description: "Updated company" })
  update(@Req() req: { user: JwtUser }, @Body() dto: UpdateCompanyDto) {
    return this.company.update(req.user, dto);
  }
}
