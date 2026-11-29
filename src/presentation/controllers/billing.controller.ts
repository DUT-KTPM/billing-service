import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { PreviewOrderUseCase } from '../../application/use-cases/preview-order.use-case';
import { PreviewOrderError } from '../../application/errors/preview-order.error';
import type { PreviewOrderOutput } from '../../application/dto/preview-order.output';
import { ApiException } from '../errors/api.exception';
import { PaymentPreviewError } from '../../domain/errors/payment-preview.error';
import { DependencyUnavailableError } from '../../application/errors/dependency-unavailable.error';
@Controller('api/billing')
export class BillingController {
  constructor(
    @Inject(PreviewOrderUseCase)
    private readonly previewOrder: PreviewOrderUseCase,
  ) {}

  @Get('orders/:id/preview')
  async preview(
    @Param('id', new ParseUUIDPipe()) orderId: string,
  ): Promise<{ data: PreviewOrderOutput }> {
    try {
      const result = await this.previewOrder.execute(orderId);
      return { data: result };
    } catch (error) {
      if (error instanceof PreviewOrderError) {
        throw new ApiException(error.code, error.message, 404);
      }
      if (error instanceof PaymentPreviewError) {
        const status = error.code === 'ORDER_IS_EMPTY' ? 422 : 409;
        throw new ApiException(error.code, error.message, status);
      }
      if (error instanceof DependencyUnavailableError) {
        throw new ApiException('DEPENDENCY_UNAVAILABLE', error.message, 503);
      }
      throw error;
    }
  }
}
