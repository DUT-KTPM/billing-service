import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { BillingErrorResponseDto } from '../dto/responses/billing-response.dto';

/** Common wire errors plus endpoint-specific statuses/codes. */
export function BillingApiErrors(extra: Record<number, string> = {}) {
  const errors: Record<number, string> = {
    400: 'VALIDATION_ERROR',
    401: 'UNAUTHORIZED',
    403: 'ACCOUNT_LOCKED, FORBIDDEN',
    500: 'INTERNAL_SERVER_ERROR',
    503: 'DEPENDENCY_UNAVAILABLE',
    ...extra,
  };
  return applyDecorators(
    ...Object.entries(errors).map(([status, description]) =>
      ApiResponse({
        status: Number(status),
        description,
        type: BillingErrorResponseDto,
      }),
    ),
  );
}
