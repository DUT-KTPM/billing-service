import { BillingError } from '../errors/billing.error';
import type { UserGateway, UserRole, UserAccount } from '../ports/user.gateway';

export class AuthorizeUser {
  constructor(private readonly users: UserGateway) {}

  async execute(
    userId: string,
    roles: readonly UserRole[],
  ): Promise<UserAccount> {
    let account: UserAccount | null;
    try {
      account = await this.users.getAuthStatus(userId);
    } catch {
      throw new BillingError('DEPENDENCY_UNAVAILABLE');
    }
    if (!account) throw new BillingError('UNAUTHORIZED');
    if (
      account.id !== userId ||
      !['STAFF', 'MANAGER'].includes(account.role) ||
      !['ACTIVE', 'LOCKED'].includes(account.status)
    ) {
      throw new BillingError('DEPENDENCY_UNAVAILABLE');
    }
    if (account.status === 'LOCKED') throw new BillingError('ACCOUNT_LOCKED');
    if (!roles.includes(account.role)) throw new BillingError('FORBIDDEN');
    return account;
  }
}
