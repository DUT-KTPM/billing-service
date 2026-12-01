import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { BillingApiErrors } from '../decorators/billing-api-errors.decorator';
import {
  InvoiceResponseDto,
  PreviewResponseDto,
} from '../dto/responses/billing-response.dto';
import type { Response } from 'express';
import { PreviewOrderUseCase } from '../../application/use-cases/preview-order.use-case';
import { CheckoutOrderUseCase } from '../../application/use-cases/checkout-order.use-case';
import type { PreviewOrderOutput } from '../../application/dto/preview-order.output';
import type { InvoiceOutput } from '../../application/dto/invoice.output';
import type { AuthenticatedUser } from '../../application/ports/token-verifier';
import { CurrentUser } from '../decorators/current-user.decorator';
import { IdempotencyKey } from '../decorators/idempotency-key.decorator';
import { Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { CheckoutOrderDto } from '../dto/requests/checkout-order.dto';

@Controller('api/billing')
@ApiTags('Checkout')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('STAFF')
export class BillingController {
  constructor(
    @Inject(PreviewOrderUseCase)
    private readonly previewOrder: PreviewOrderUseCase,
    @Inject(CheckoutOrderUseCase)
    private readonly checkoutOrder: CheckoutOrderUseCase,
  ) {}

  @Get('orders/:id/preview')
  @ApiOperation({
    summary: 'Preview an open order without recording payment (STAFF)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: PreviewResponseDto })
  @BillingApiErrors({
    404: 'ORDER_NOT_FOUND',
    409: 'CHECKOUT_IN_PROGRESS, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID',
    422: 'ORDER_IS_EMPTY',
  })
  async preview(
    @Param('id', new ParseUUIDPipe()) orderId: string,
  ): Promise<{ data: PreviewOrderOutput }> {
    return { data: await this.previewOrder.execute(orderId.toLowerCase()) };
  }

  @Post('orders/:id/checkout')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    description: 'Idempotent replay; no downstream calls repeated',
    type: InvoiceResponseDto,
  })
  @ApiCreatedResponse({
    description: 'Invoice committed, Order paid and Table released',
    type: InvoiceResponseDto,
  })
  @BillingApiErrors({
    404: 'ORDER_NOT_FOUND',
    409: 'CHECKOUT_IN_PROGRESS, IDEMPOTENCY_KEY_REUSED, ORDER_ALREADY_CANCELLED, ORDER_ALREADY_PAID, PAYMENT_AMOUNT_CHANGED, VERSION_CONFLICT',
    422: 'ORDER_IS_EMPTY',
    503: 'DEPENDENCY_UNAVAILABLE. A known invoice commit includes paymentRecorded=true, invoiceId/orderId/checkoutId and manualReconciliationRequired=true. An ambiguous commit never asserts that payment was not recorded.',
  })
  @ApiOperation({
    summary:
      'Confirm manual payment (Order/Table integration not connected yet)',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    schema: { type: 'string', format: 'uuid' },
  })
  async checkout(
    @Param('id', new ParseUUIDPipe()) orderId: string,
    @IdempotencyKey(new ParseUUIDPipe()) checkoutId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CheckoutOrderDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ data: InvoiceOutput }> {
    const result = await this.checkoutOrder.execute({
      ...body,
      orderId: orderId.toLowerCase(),
      checkoutId: checkoutId.toLowerCase(),
      staffId: user.id,
    });
    response.status(result.replayed ? 200 : 201);
    return { data: result.invoice };
  }
}
