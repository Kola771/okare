import { Controller, Get, Post, Patch, Param, Body, UseGuards } from '@nestjs/common';
import { ClaimRequestsService } from './claim-requests.service';
import { CreateClaimRequestDto } from './dto/create-claim-request.dto';
import { ReviewClaimDto } from './dto/review-claim.dto';
import { GenerateClaimCodeDto } from './dto/generate-claim-code.dto';
import { ClaimByCodeDto } from './dto/claim-by-code.dto';
import { ClaimByPhoneDto } from './dto/claim-by-phone.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

@Controller('claim-requests')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClaimRequestsController {
  constructor(private readonly service: ClaimRequestsService) {}

  // --- Admin routes ---

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.service.findAllForAdmin();
  }

  @Get('pending')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findPending() {
    return this.service.findPending();
  }

  @Get('mine')
  findMine(@CurrentUser() user: User) {
    return this.service.findMine(user.id);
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
  review(@Param('id') id: string, @Body() dto: ReviewClaimDto, @CurrentUser() user: User) {
    return this.service.review(id, dto, user);
  }

  // --- Agent/admin: generate a claim code for a vendor ---

  @Post('claim-code')
  @Roles(Role.FIELD_AGENT, Role.ADMIN, Role.SUPER_ADMIN)
  generateClaimCode(@Body() dto: GenerateClaimCodeDto, @CurrentUser() user: User) {
    return this.service.generateClaimCode(dto.vendorId, user);
  }

  // --- Client routes ---

  @Post('by-code')
  claimByCode(@Body() dto: ClaimByCodeDto, @CurrentUser() user: User) {
    return this.service.claimByCode(dto.code, user);
  }

  @Post('by-phone')
  claimByPhone(@Body() dto: ClaimByPhoneDto, @CurrentUser() user: User) {
    return this.service.claimByPhone(dto.phone, user);
  }
}
