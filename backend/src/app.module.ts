import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import dataSource from './datasource';
import { RedisCacheModule } from './common/cache/redis-cache.module';
import { AppThrottleModule } from './common/throttle/throttle.module';
import { AuthModule } from './auth/auth.module';
import { MaintenanceModule } from './maintenance/maintenance.module';
import { CountriesModule } from './countries/countries.module';
import { CitiesModule } from './cities/cities.module';
import { ZoneCategoriesModule } from './zone-categories/zone-categories.module';
import { ZonesModule } from './zones/zones.module';
import { NeighborhoodsModule } from './neighborhoods/neighborhoods.module';
import { PriceGridModule } from './price-grid/price-grid.module';
import { PublicHolidaysModule } from './public-holidays/public-holidays.module';
import { DishCategoriesModule } from './dish-categories/dish-categories.module';
import { SettingsModule } from './settings/settings.module';
import { VendorsModule } from './vendors/vendors.module';
import { MediaModule } from './media/media.module';
import { PointsOfSaleModule } from './points-of-sale/points-of-sale.module';
import { DishesModule } from './dishes/dishes.module';
import { DailySpecialsModule } from './daily-specials/daily-specials.module';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { ScopeModule } from './scope/scope.module';
import { AgentZonesModule } from './agent-zones/agent-zones.module';
import { PosDayOverridesModule } from './pos-day-overrides/pos-day-overrides.module';
import { FavoritesModule } from './favorites/favorites.module';
import { ContactEventsModule } from './contact-events/contact-events.module';
import { ContactFollowUpsModule } from './contact-follow-ups/contact-follow-ups.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ReportsModule } from './reports/reports.module';
import { ClaimRequestsModule } from './claim-requests/claim-requests.module';
import { ResponseTestsModule } from './response-tests/response-tests.module';
import { PushSubscriptionsModule } from './push-subscriptions/push-subscriptions.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PlatformStatsModule } from './platform-stats/platform-stats.module';
import { PosStatsModule } from './pos-stats/pos-stats.module';
import { PosDishStatsModule } from './pos-dish-stats/pos-dish-stats.module';
import { StatsShareLinksModule } from './stats-share-links/stats-share-links.module';
import { SubscriptionOrdersModule } from './subscription-orders/subscription-orders.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { PaymentsModule } from './payments/payments.module';
import { PaymentEventsModule } from './payment-events/payment-events.module';
import { WaitlistModule } from './waitlist/waitlist.module';
import { SubscriptionLaunchesModule } from './subscription-launches/subscription-launches.module';
import { VendorNoticesModule } from './vendor-notices/vendor-notices.module';
import { RolePermissionsModule } from './role-permissions/role-permissions.module';
import { SessionsModule } from './sessions/sessions.module';
import { CatalogModule } from './catalog/catalog.module';
import { UsersAdminModule } from './users-admin/users-admin.module';
import { GeographyAdminModule } from './geography-admin/geography-admin.module';
import { AdminDashboardModule } from './admin-dashboard/admin-dashboard.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot(dataSource.options),
    RedisCacheModule,
    AppThrottleModule,
    AuthModule,
    ScopeModule,
    CountriesModule,
    CitiesModule,
    ZoneCategoriesModule,
    ZonesModule,
    NeighborhoodsModule,
    PriceGridModule,
    PublicHolidaysModule,
    DishCategoriesModule,
    SettingsModule,
    VendorsModule,
    MediaModule,
    PointsOfSaleModule,
    DishesModule,
    DailySpecialsModule,
    AuditLogsModule,
    AgentZonesModule,
    PosDayOverridesModule,
    FavoritesModule,
    ContactEventsModule,
    ContactFollowUpsModule,
    ReviewsModule,
    ReportsModule,
    ClaimRequestsModule,
    ResponseTestsModule,
    PushSubscriptionsModule,
    NotificationsModule,
    PlatformStatsModule,
    PosStatsModule,
    PosDishStatsModule,
    StatsShareLinksModule,
    SubscriptionOrdersModule,
    SubscriptionsModule,
    PaymentsModule,
    PaymentEventsModule,
    WaitlistModule,
    SubscriptionLaunchesModule,
    VendorNoticesModule,
    RolePermissionsModule,
    SessionsModule,
    CatalogModule,
    UsersAdminModule,
    GeographyAdminModule,
    AdminDashboardModule,
    MaintenanceModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
