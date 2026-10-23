import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Therapist } from '../cms/therapist.entity';
import { MailModule } from '../mail/mail.service';
import { PaymentsModule } from '../payments/payments.module';
import { User } from '../users/user.entity';
import { UsersModule } from '../users/users.module';
import { Availability, Booking, DayOff } from './booking.entities';
import { BookingService } from './booking.service';
import { BookingsAdminController, BookingsController, PublicSlotsController, TherapistPortalController } from './booking.controllers';

@Module({
  imports: [TypeOrmModule.forFeature([Booking, Availability, DayOff, Therapist, User]), PaymentsModule, UsersModule, MailModule],
  controllers: [PublicSlotsController, BookingsController, TherapistPortalController, BookingsAdminController],
  providers: [BookingService],
  exports: [BookingService],
})
export class BookingModule {}
