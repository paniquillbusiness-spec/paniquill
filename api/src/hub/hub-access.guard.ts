import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { UsersService } from '../users/users.service';

/** Blocks Journal Hub tools once the 7-day trial is over and no paid plan is active. */
@Injectable()
export class HubAccessGuard implements CanActivate {
  constructor(private readonly users: UsersService) {}

  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user;
    if (user && this.users.access(user).hasHubAccess) return true;
    throw new HttpException(
      { message: 'Your free week has ended. Choose a plan to keep using Journal Hub.', code: 'PLAN_REQUIRED' },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
