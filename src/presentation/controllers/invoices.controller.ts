import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { GetInvoiceUseCase } from '../../application/use-cases/get-invoice.use-case';
import { ListInvoicesUseCase } from '../../application/use-cases/list-invoices.use-case';
import { ListInvoicesQueryDto } from '../dto/requests/invoice-query.dto';
import {
  InvoiceListResponseDto,
  InvoiceResponseDto,
} from '../dto/responses/billing-response.dto';
import { BillingApiErrors } from '../decorators/billing-api-errors.decorator';
import { Roles } from '../decorators/roles.decorator';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';

@Controller('api/billing/invoices')
@ApiTags('Invoices')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('MANAGER')
export class InvoicesController {
  constructor(
    @Inject(ListInvoicesUseCase)
    private readonly listInvoices: ListInvoicesUseCase,
    @Inject(GetInvoiceUseCase) private readonly getInvoice: GetInvoiceUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List recorded invoices, newest paidAt first (MANAGER)',
  })
  @ApiOkResponse({ type: InvoiceListResponseDto })
  @BillingApiErrors()
  list(@Query() query: ListInvoicesQueryDto): Promise<InvoiceListResponseDto> {
    return this.listInvoices.execute(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read an immutable invoice (MANAGER)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: InvoiceResponseDto })
  @BillingApiErrors({ 404: 'INVOICE_NOT_FOUND' })
  async detail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<InvoiceResponseDto> {
    return { data: await this.getInvoice.execute(id.toLowerCase()) };
  }
}
