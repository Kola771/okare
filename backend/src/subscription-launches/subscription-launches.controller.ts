import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { SubscriptionLaunchesService } from './subscription-launches.service';
import { CreateSubscriptionLaunchDto } from './dto/create-subscription-launch.dto';
import { DeactivateLaunchDto } from './dto/deactivate-launch.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { CurrentUser } from '@/auth/decorators/current-user.decorator';
import { Role, User } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/subscription-launches
 *
 * GET / GET :id / POST / PATCH :id/deactivate — lancements d'abonnement
 */
@Controller('subscription-launches')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class SubscriptionLaunchesController {
  constructor(private readonly service: SubscriptionLaunchesService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateSubscriptionLaunchDto, @CurrentUser() user: User) {
    return this.service.create(dto, user.id);
  }

  @Patch(':id/deactivate')
  deactivate(
    @Param('id') id: string,
    @Body() dto: DeactivateLaunchDto,
    @CurrentUser() user: User,
  ) {
    return this.service.deactivate(id, dto, user.id);
  }
}
