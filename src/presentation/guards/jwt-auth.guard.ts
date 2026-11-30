import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { AuthenticateUser } from '../../application/authorization/authenticate-user';
import type { AuthenticatedRequest } from '../decorators/current-user.decorator';
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(AuthenticateUser) private readonly authenticate: AuthenticateUser,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.authenticate.execute(
      request.headers.authorization,
    );
    return true;
  }
}
