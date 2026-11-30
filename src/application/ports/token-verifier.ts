export interface AuthenticatedUser {
  readonly id: string;
}
export interface TokenVerifier {
  verify(token: string): Promise<AuthenticatedUser>;
}
