import { CanActivate, ExecutionContext, Injectable, SetMetadata, createParamDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { Role, User } from '../users/user.entity';
import { Perm, can } from '../common/perms';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
/** Which admin area an endpoint belongs to, so limited staff can use it. No @Perm = owner only. */
export const RequirePerm = (perm: Perm) => SetMetadata('perm', perm);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>('roles', [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const user: User | undefined = context.switchToHttp().getRequest().user;
    if (!user) return false;
    if (roles.includes(user.role)) return true;
    // Staff may use an admin endpoint only if it is marked with an area their staff role covers.
    if (user.role === 'staff' && roles.includes('admin')) {
      const perm = this.reflector.getAllAndOverride<Perm>('perm', [context.getHandler(), context.getClass()]);
      return can(user, perm);
    }
    return false;
  }
}

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): User => {
  return ctx.switchToHttp().getRequest().user;
});
