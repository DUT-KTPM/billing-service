import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from '../errors/api.exception';
import {
  BillingError,
  type BillingErrorCode,
} from '../../application/errors/billing.error';
import { PaymentPreviewError } from '../../domain/errors/payment-preview.error';
import { PreviewOrderError } from '../../application/errors/preview-order.error';
import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
const billingStatus: Record<BillingErrorCode, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  ACCOUNT_LOCKED: 403,
  VALIDATION_ERROR: 400,
  DEPENDENCY_UNAVAILABLE: 503,
  ORDER_NOT_FOUND: 404,
  INVOICE_NOT_FOUND: 404,
  REVENUE_OVERFLOW: 500,
  ORDER_ALREADY_PAID: 409,
  ORDER_ALREADY_CANCELLED: 409,
  CHECKOUT_IN_PROGRESS: 409,
  ORDER_IS_EMPTY: 422,
  IDEMPOTENCY_KEY_REUSED: 409,
  PAYMENT_AMOUNT_CHANGED: 409,
  VERSION_CONFLICT: 409,
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    if (exception instanceof BillingError) {
      exception = new ApiException(
        exception.code,
        exception.message,
        billingStatus[exception.code],
        exception.details,
      );
    } else if (exception instanceof PaymentPreviewError) {
      exception = new ApiException(
        exception.code,
        exception.message,
        billingStatus[exception.code],
      );
    } else if (exception instanceof PreviewOrderError) {
      exception = new ApiException(exception.code, exception.message, 404);
    } else if (exception instanceof DependencyUnavailableError) {
      exception = new ApiException(
        'DEPENDENCY_UNAVAILABLE',
        'Dependency unavailable',
        503,
      );
    }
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
    if (
      exception instanceof ApiException &&
      (status === 503 ||
        (status === 500 && exception.code === 'REVENUE_OVERFLOW'))
    ) {
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (status >= 500) {
      code = 'INTERNAL_SERVER_ERROR';
      message = 'Internal server error';
    } else if (exception instanceof ApiException) {
      code = exception.code;
      message = exception.message;
      details = exception.details;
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
