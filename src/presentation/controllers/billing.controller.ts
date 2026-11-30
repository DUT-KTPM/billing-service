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
import { ApiBearerAuth, ApiHeader, ApiOperation } from '@nestjs/swagger';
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
  async preview(
    @Param('id', new ParseUUIDPipe()) orderId: string,
  ): Promise<{ data: PreviewOrderOutput }> {
    return { data: await this.previewOrder.execute(orderId.toLowerCase()) };
  }

  @Post('orders/:id/checkout')
  @ApiOperation({
    summary:
      'Confirm manual payment (persistence/integration not connected yet)',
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
