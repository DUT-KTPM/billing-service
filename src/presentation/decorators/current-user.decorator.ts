import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../application/ports/token-verifier';
import { ApiException } from '../errors/api.exception';
export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser => {
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new ApiException('UNAUTHORIZED', 'UNAUTHORIZED', 401);
    return user;
  },
);
