import { HttpException } from '@nestjs/common';
export class ApiException extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: number,
    public readonly details: Record<string, unknown> | null = null,
  ) {
    super(message, status);
  }
}
