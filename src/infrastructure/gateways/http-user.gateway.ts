import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
import type {
  UserAccount,
  UserGateway,
} from '../../application/ports/user.gateway';
import { InternalHttpClient } from './internal-http.client';

export class HttpUserGateway implements UserGateway {
  constructor(private readonly client: InternalHttpClient) {}

  async getAuthStatus(userId: string): Promise<UserAccount | null> {
    const { status, data, errorCode } = await this.client.request(
      `/internal/users/${encodeURIComponent(userId)}/auth-status`,
    );
    if (status === 404 && errorCode === 'USER_NOT_FOUND') return null;
    if (
      status !== 200 ||
      !data ||
      data.id !== userId ||
      (data.role !== 'STAFF' && data.role !== 'MANAGER') ||
      (data.status !== 'ACTIVE' && data.status !== 'LOCKED')
    )
      throw new DependencyUnavailableError();
    return { id: userId, role: data.role, status: data.status };
  }
}
