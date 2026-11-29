import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from '../errors/api.exception';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    let code =
      status === 400
        ? 'VALIDATION_ERROR'
        : status === 404
          ? 'NOT_FOUND'
          : 'HTTP_ERROR';
    let message = 'Request failed';
    let details: Record<string, unknown> | null = null;
    if (exception instanceof ApiException && status === 503) {
      code = exception.code;
      message = exception.message;
    } else if (status >= 500) {
      code = 'INTERNAL_SERVER_ERROR';
      message = 'Internal server error';
    } else if (exception instanceof ApiException) {
      code = exception.code;
      message = exception.message;
    } else if (exception instanceof HttpException) {
      const body = exception.getResponse();
      if (typeof body === 'string') message = body;
      else {
        const value = body as { message?: unknown };
        if (typeof value.message === 'string') message = value.message;
        else if (Array.isArray(value.message)) {
          message = 'Request validation failed';
          details = {
            messages: value.message.filter(
              (item): item is string => typeof item === 'string',
            ),
          };
        }
      }
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(status)
      .json({ error: { code, message, details } });
  }
}
