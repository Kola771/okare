import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { ScopeService } from '@/scope/scope.service';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';
import { Review } from '@/entities/review.entity';

/**
 * CRUD — /api/v1/reviews
 *
 * GET / GET pos/:posId / GET :id / POST / PATCH :id — avis clients
 */
@Controller('reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReviewsController {
  constructor(
    private readonly service: ReviewsService,
    private readonly scope: ScopeService,
  ) {}

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findByPos(@Param('posId') posId: string, @CurrentUser() user: User) {
    await this.scope.assertPos(user, posId, 'pos.update');
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  async findOne(@Param('id') id: string, @CurrentUser() user: User) {
    await this.scope.assertPosOf(user, Review, id, 'pos.update', 'Avis introuvable.');
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.CLIENT, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateReviewDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  /** Réponse du vendeur (ses points). Masquer ou republier un avis demande `review.moderate` : admins seulement. */
  @Patch(':id')
  @Roles(Role.ADMIN, Role.VENDOR, Role.SUPER_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateReviewDto,
    @CurrentUser() user: User,
  ) {
    if (dto.status !== undefined || dto.hiddenReason !== undefined) {
      await this.scope.assertPermission(user, 'review.moderate');
    }
    await this.scope.assertPosOf(user, Review, id, 'review.reply', 'Avis introuvable.');
    return this.service.update(id, dto, user.id);
  }
}
