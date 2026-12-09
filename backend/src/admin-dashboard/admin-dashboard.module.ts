import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminDashboardController } from './admin-dashboard.controller';
import { AdminDashboardService } from './admin-dashboard.service';
import { PointOfSale } from '@/entities/point-of-sale.entity';
import { ContactEvent } from '@/entities/contact-event.entity';
import { PosDailyStats } from '@/entities/pos-daily-stats.entity';
import { Review } from '@/entities/review.entity';
import { AuditLog } from '@/entities/audit-log.entity';
import { Report } from '@/entities/report.entity';
import { User } from '@/entities/user.entity';
import { Zone } from '@/entities/zone.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PointOfSale, ContactEvent, PosDailyStats,
      Review, AuditLog, Report, User, Zone,
    ]),
  ],
  controllers: [AdminDashboardController],
  providers: [AdminDashboardService],
})
export class AdminDashboardModule {}
