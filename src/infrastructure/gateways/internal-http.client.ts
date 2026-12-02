import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class InternalHttpClient {
  constructor(
    private readonly baseUrl: string,
    private readonly serviceToken: string,
    private readonly timeoutMs = 5000,
  ) {}

  async request(path: string, payload?: Record<string, unknown>) {
    try {
      const base = new URL(this.baseUrl);
      if (
        !['http:', 'https:'].includes(base.protocol) ||
        base.username ||
        base.password ||
        !this.serviceToken.trim()
      )
        throw new DependencyUnavailableError();

      const response = await fetch(new URL(path, base), {
        method: payload === undefined ? 'GET' : 'POST',
        headers: {
          Accept: 'application/json',
          'X-Service-Name': 'billing',
          'X-Service-Token': this.serviceToken,
          ...(payload === undefined
            ? {}
            : { 'Content-Type': 'application/json' }),
        },
        body: payload === undefined ? undefined : JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
        redirect: 'error',
      });
      const body: unknown = await response.json();
      const envelope = isRecord(body) ? body : {};
      return {
        status: response.status,
        data: isRecord(envelope.data) ? envelope.data : undefined,
        errorCode: isRecord(envelope.error) ? envelope.error.code : undefined,
      };
    } catch {
      throw new DependencyUnavailableError();
    }
  }
}
