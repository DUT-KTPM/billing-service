import { generateKeyPairSync, sign } from 'node:crypto';
import { ids } from './billing-fixture';

export function jwtFixture() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  return {
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
    token(
      patch: Record<string, unknown> = {},
      headerPatch: Record<string, unknown> = {},
    ) {
      const now = Math.floor(Date.now() / 1000);
      const header = Buffer.from(
        JSON.stringify({ alg: 'RS256', typ: 'JWT', ...headerPatch }),
      ).toString('base64url');
      const payload = Buffer.from(
        JSON.stringify({
          sub: ids.staff,
          iss: 'csms-user-service',
          aud: 'csms-api',
          iat: now,
          exp: now + 1800,
          ...patch,
        }),
      ).toString('base64url');
      const message = `${header}.${payload}`;
      return `${message}.${sign('RSA-SHA256', Buffer.from(message), privateKey).toString('base64url')}`;
    },
  };
}
