import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ClaimRequestsService } from './claim-requests.service';
import { CreateClaimRequestDto } from './dto/create-claim-request.dto';
import { ReviewClaimDto } from './dto/review-claim.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/claim-requests
 *
 * GET / GET :id / POST / PATCH :id/review — demandes de rattachement vendeur
 */
@Controller('claim-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClaimRequestsController {
  constructor(private readonly service: ClaimRequestsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.service.findAll();
  }

  @Get('pending')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findPending() {
    return this.service.findPending();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.VENDOR, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateClaimRequestDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id/review')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  review(
    @Param('id') id: string,
    @Body() dto: ReviewClaimDto,
    @CurrentUser() user: User,
  ) {
    return this.service.review(id, dto, user.id);
  }
}
