import { Rs256TokenVerifier } from '../../src/infrastructure/auth/rs256-token-verifier';
import { AuthenticateUser } from '../../src/application/authorization/authenticate-user';
import { AuthorizeUser } from '../../src/application/authorization/authorize-user';
import type { UserAccount } from '../../src/application/ports/user.gateway';
import { jwtFixture } from '../support/jwt-fixture';
import { ids } from '../support/billing-fixture';

describe('Authentication', () => {
  const keys = jwtFixture();
  const verifier = new Rs256TokenVerifier(keys.publicKey);
  it('verifies RS256 signature and canonical claims', async () => {
    await expect(verifier.verify(keys.token())).resolves.toEqual({
      id: ids.staff,
    });
  });
  it.each([
    { iss: 'wrong' },
    { aud: 'wrong' },
    { sub: 'invalid' },
    { iat: undefined },
    { exp: undefined },
    { exp: 0 },
    { nbf: 9999999999 },
    { iat: 9999999999 },
  ])('rejects invalid claims %j', async (claims) => {
    await expect(verifier.verify(keys.token(claims))).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });
  it('rejects tokens with a lifetime other than 30 minutes', async () => {
    await expect(
      verifier.verify(
        keys.token({ exp: Math.floor(Date.now() / 1000) + 3600 }),
      ),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
  });
  it('rejects other algorithms and unsupported critical headers', async () => {
    for (const header of [
      { alg: 'none' },
      { alg: 'HS256' },
      { crit: ['custom'] },
    ]) {
      await expect(
        verifier.verify(keys.token({}, header)),
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    }
  });
  it('rejects a signature from a different RSA key', async () => {
    await expect(verifier.verify(jwtFixture().token())).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });
  it('fails closed when verification configuration is missing or invalid', async () => {
    for (const publicKey of ['', 'invalid-key']) {
      await expect(
        new Rs256TokenVerifier(publicKey).verify(keys.token()),
      ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    }
  });
  it.each([undefined, '', 'Basic token', 'Bearer', 'Bearer one two'])(
    'rejects malformed authorization %s',
    async (header) => {
      await expect(
        new AuthenticateUser(verifier).execute(header),
      ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    },
  );
});

describe('Current account authorization', () => {
  const account: UserAccount = {
    id: ids.staff,
    role: 'STAFF',
    status: 'ACTIVE',
  };
  it('allows exactly the current role', async () => {
    const authorize = new AuthorizeUser({ getAuthStatus: async () => account });
    await expect(authorize.execute(ids.staff, ['STAFF'])).resolves.toEqual(
      account,
    );
    await expect(
      authorize.execute(ids.staff, ['MANAGER']),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
  it.each([
    [null, 'UNAUTHORIZED'],
    [{ ...account, status: 'LOCKED' }, 'ACCOUNT_LOCKED'],
    [{ ...account, role: 'MANAGER' }, 'FORBIDDEN'],
    [{ ...account, id: ids.table }, 'DEPENDENCY_UNAVAILABLE'],
    [{ ...account, status: 'UNKNOWN' }, 'DEPENDENCY_UNAVAILABLE'],
  ])(
    'rejects unavailable/locked/wrong-role/mismatched accounts',
    async (value, code) => {
      const authorize = new AuthorizeUser({
        getAuthStatus: async () => value as UserAccount | null,
      });
      await expect(
        authorize.execute(ids.staff, ['STAFF']),
      ).rejects.toMatchObject({ code });
    },
  );
  it('fails closed when the account provider fails', async () => {
    const authorize = new AuthorizeUser({
      getAuthStatus: async () => {
        throw new Error('secret');
      },
    });
    await expect(authorize.execute(ids.staff, ['STAFF'])).rejects.toMatchObject(
      { code: 'DEPENDENCY_UNAVAILABLE' },
    );
  });
});
