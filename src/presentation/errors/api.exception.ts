import { HttpException } from '@nestjs/common';
export class ApiException extends HttpException {
  constructor(
    public readonly code: string,
    message: string,
    status: number,
  ) {
    super(message, status);
  }
}
