export type UserRole = 'STAFF' | 'MANAGER';
export interface UserAccount {
  readonly id: string;
  readonly role: UserRole;
  readonly status: 'ACTIVE' | 'LOCKED';
}
export interface UserGateway {
  getAuthStatus(userId: string): Promise<UserAccount | null>;
}
