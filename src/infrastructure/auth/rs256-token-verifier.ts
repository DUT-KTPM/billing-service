import { createPublicKey, verify } from 'node:crypto';
import type {
  TokenVerifier,
  AuthenticatedUser,
} from '../../application/ports/token-verifier';
import { BillingError } from '../../application/errors/billing.error';

const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export class Rs256TokenVerifier implements TokenVerifier {
  constructor(private readonly publicKey: string) {}

  verify(token: string): Promise<AuthenticatedUser> {
    if (!this.publicKey)
      return Promise.reject(new BillingError('DEPENDENCY_UNAVAILABLE'));
    let key;
    try {
      key = createPublicKey(this.publicKey.replace(/\\n/g, '\n'));
      if (
        key.asymmetricKeyType !== 'rsa' ||
        (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
      )
        throw new Error('Invalid key');
    } catch {
      return Promise.reject(new BillingError('DEPENDENCY_UNAVAILABLE'));
    }
    try {
      const parts = token.split('.');
      if (
        token.length > 16384 ||
        parts.length !== 3 ||
        parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p))
      )
        throw new Error('Invalid token');
      const header: unknown = JSON.parse(
        Buffer.from(parts[0], 'base64url').toString('utf8'),
      );
      const claims: unknown = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf8'),
      );
      if (
        !record(header) ||
        header.alg !== 'RS256' ||
        header.crit !== undefined ||
        header.b64 !== undefined ||
        !verify(
          'RSA-SHA256',
          Buffer.from(`${parts[0]}.${parts[1]}`),
          key,
          Buffer.from(parts[2], 'base64url'),
        ) ||
        !record(claims)
      )
        throw new Error('Invalid token');
      const now = Math.floor(Date.now() / 1000);
      const audience = claims.aud;
      if (
        claims.iss !== 'csms-user-service' ||
        !(
          audience === 'csms-api' ||
          (Array.isArray(audience) &&
            audience.every((a) => typeof a === 'string') &&
            audience.includes('csms-api'))
        ) ||
        typeof claims.sub !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          claims.sub,
        ) ||
        typeof claims.iat !== 'number' ||
        !Number.isSafeInteger(claims.iat) ||
        claims.iat > now ||
        typeof claims.exp !== 'number' ||
        !Number.isSafeInteger(claims.exp) ||
        claims.exp <= now ||
        claims.exp - claims.iat !== 1800 ||
        (claims.nbf !== undefined &&
          (typeof claims.nbf !== 'number' ||
            !Number.isSafeInteger(claims.nbf) ||
            claims.nbf > now))
      )
        throw new Error('Invalid claims');
      return Promise.resolve({ id: claims.sub.toLowerCase() });
    } catch {
      return Promise.reject(new BillingError('UNAUTHORIZED'));
    }
  }
}
