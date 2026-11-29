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
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/reviews
 *
 * GET / GET pos/:posId / GET :id / POST / PATCH :id — avis clients
 */
@Controller('reviews')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Get('pos/:posId')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findByPos(@Param('posId') posId: string) {
    return this.service.findByPos(posId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.FIELD_AGENT, Role.VENDOR, Role.SUPER_ADMIN)
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  @Roles(Role.CLIENT, Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateReviewDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.VENDOR, Role.SUPER_ADMIN)
  update(
    @Param('id') id: string,
    @Body() dto: UpdateReviewDto,
    @CurrentUser() user: User,
  ) {
    return this.service.update(id, dto, user.id);
  }
}
