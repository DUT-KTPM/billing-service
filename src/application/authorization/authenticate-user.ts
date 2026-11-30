import { BillingError } from '../errors/billing.error';
import type { TokenVerifier, AuthenticatedUser } from '../ports/token-verifier';

export class AuthenticateUser {
  constructor(private readonly tokens: TokenVerifier) {}
  async execute(authorization: unknown): Promise<AuthenticatedUser> {
    if (
      typeof authorization !== 'string' ||
      !/^Bearer [^\s]+$/i.test(authorization)
    ) {
      throw new BillingError('UNAUTHORIZED');
    }
    try {
      return await this.tokens.verify(authorization.slice(7));
    } catch (error) {
      if (error instanceof BillingError) throw error;
      throw new BillingError('DEPENDENCY_UNAVAILABLE');
    }
  }
}
