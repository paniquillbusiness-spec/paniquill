import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { ContactModule } from './contact/contact.module';
import { HubModule } from './hub/hub.module';
import { AdminModule } from './admin/admin.module';
import { CmsModule } from './cms/cms.module';
import { MailModule } from './mail/mail.service';
import { NewsletterModule } from './newsletter/newsletter';
import { PlansModule } from './plans/plans';
import { CompanionModule } from './companion/companion.controller';
import { AccountModule } from './account/account';
import { BookingModule } from './booking/booking.module';
import { SettingsModule } from './settings/settings';
import { UploadsModule } from './uploads/uploads';
import { CryptoModule } from './common/crypto.service';
import { StaffModule } from './admin/staff';
import { ReviewsModule } from './reviews/reviews';
import { CareersModule } from './careers/careers';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{
      ttl: 60_000,
      limit: 100,
      // The website's own server (page rendering for search engines) calls the API with a shared secret, so it is not counted as one noisy visitor.
      skipIf: (ctx) => {
        const secret = process.env.SSR_SECRET;
        return !!secret && ctx.switchToHttp().getRequest().headers['x-ssr-secret'] === secret;
      },
    }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('DATABASE_URL'),
        ssl: config.get('DATABASE_SSL') === 'true' ? { rejectUnauthorized: false } : false,
        autoLoadEntities: true,
        // Development (or DB_SYNC=true): tables are created automatically. Production: tables are built and upgraded by the migration files in src/migrations.
        synchronize: config.get('NODE_ENV') !== 'production' || config.get('DB_SYNC') === 'true',
        migrations: [join(__dirname, 'migrations', '*.js')],
        migrationsRun: config.get('NODE_ENV') === 'production' && config.get('DB_SYNC') !== 'true',
      }),
    }),
    CryptoModule,
    StaffModule,
    ReviewsModule,
    CareersModule,
    UsersModule,
    PlansModule,
    SettingsModule,
    BookingModule,
    AccountModule,
    UploadsModule,
    CompanionModule,
    AuthModule,
    ProductsModule,
    OrdersModule,
    ContactModule,
    HubModule,
    AdminModule,
    CmsModule,
    MailModule,
    NewsletterModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
