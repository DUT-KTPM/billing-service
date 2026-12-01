import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { GetDailyRevenueUseCase } from '../../application/use-cases/get-daily-revenue.use-case';
import { DailyRevenueQueryDto } from '../dto/requests/invoice-query.dto';
import { DailyRevenueResponseDto } from '../dto/responses/billing-response.dto';
import { BillingApiErrors } from '../decorators/billing-api-errors.decorator';
import { Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

@Controller('api/billing/revenue')
@ApiTags('Revenue')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MANAGER')
export class RevenueController {
  constructor(
    @Inject(GetDailyRevenueUseCase)
    private readonly revenue: GetDailyRevenueUseCase,
  ) {}

  @Get('daily')
  @ApiOperation({
    summary: 'Daily recorded revenue in Asia/Ho_Chi_Minh (MANAGER)',
  })
  @ApiOkResponse({ type: DailyRevenueResponseDto })
  @BillingApiErrors({ 500: 'INTERNAL_SERVER_ERROR, REVENUE_OVERFLOW' })
  async daily(
    @Query() query: DailyRevenueQueryDto,
  ): Promise<DailyRevenueResponseDto> {
    return { data: await this.revenue.execute(query.date) };
  }
}
