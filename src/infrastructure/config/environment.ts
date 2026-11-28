import { DEFAULT_PORT } from './service.config';

export interface Environment {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  DATABASE_ENABLED: boolean;
  DATABASE_URL?: string;
  DIRECT_DATABASE_URL?: string;
}

// Configuration errors name the field, never echo connection strings or secrets.
export function validateDatabaseUrl(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim())
    throw new Error(field + ' is required');
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(field + ' must be a PostgreSQL URL');
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    url.pathname !== '/neondb'
  ) {
    throw new Error(
      field + ' must target the owned Neon project database neondb',
    );
  }
  if (
    !['require', 'verify-ca', 'verify-full'].includes(
      url.searchParams.get('sslmode') ?? '',
    )
  ) {
    throw new Error(field + ' requires TLS via sslmode');
  }
  // Avoid connection-string options overriding certificate verification below.
  for (const key of url.searchParams.keys()) {
    if (key.startsWith('ssl') && key !== 'sslmode')
      throw new Error(field + ' has unsupported TLS options');
  }
  return value;
}

export function validateEnvironment(
  input: Record<string, unknown>,
): Environment {
  const mode = input.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(String(mode)))
    throw new Error('NODE_ENV is invalid');
  const rawPort = input.PORT ?? DEFAULT_PORT;
  if (!/^\d+$/.test(String(rawPort)))
    throw new Error('PORT must be an integer between 1 and 65535');
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer between 1 and 65535');
  const enabled = input.DATABASE_ENABLED ?? 'false';
  if (enabled !== 'true' && enabled !== 'false')
    throw new Error('DATABASE_ENABLED must be true or false');
  return {
    NODE_ENV: mode as Environment['NODE_ENV'],
    PORT: port,
    DATABASE_ENABLED: enabled === 'true',
    DATABASE_URL:
      enabled === 'true'
        ? validateDatabaseUrl(input.DATABASE_URL, 'DATABASE_URL')
        : undefined,
    DIRECT_DATABASE_URL:
      typeof input.DIRECT_DATABASE_URL === 'string'
        ? input.DIRECT_DATABASE_URL
        : undefined,
  };
}
