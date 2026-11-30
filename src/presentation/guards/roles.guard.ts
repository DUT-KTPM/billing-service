import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthorizeUser } from '../../application/authorization/authorize-user';
import { BillingError } from '../../application/errors/billing.error';
import type { UserRole } from '../../application/ports/user.gateway';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator';
import { ROLES_METADATA } from '../decorators/roles.decorator';
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthorizeUser) private readonly authorize: AuthorizeUser,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const roles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new BillingError('UNAUTHORIZED');
    if (!roles?.length) throw new BillingError('FORBIDDEN');
    await this.authorize.execute(user.id, roles);
    return true;
  }
}
