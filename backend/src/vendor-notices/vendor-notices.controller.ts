import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { VendorNoticesService } from './vendor-notices.service';
import { CreateVendorNoticeDto } from './dto/create-vendor-notice.dto';
import { UpdateVendorNoticeDto } from './dto/update-vendor-notice.dto';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard';
import { RolesGuard } from '@/auth/guards/roles.guard';
import { Roles } from '@/auth/decorators/roles.decorator';
import { Role } from '@/entities/user.entity';

/**
 * CRUD — /api/v1/vendor-notices
 *
 * GET / GET vendor/:vendorId / GET :id / POST / PATCH :id — notifications vendeurs
 */
@Controller('vendor-notices')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.SUPER_ADMIN)
export class VendorNoticesController {
  constructor(private readonly service: VendorNoticesService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('vendor/:vendorId')
  findByVendor(@Param('vendorId') vendorId: string) {
    return this.service.findByVendor(vendorId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateVendorNoticeDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateVendorNoticeDto) {
    return this.service.update(id, dto);
  }
}
