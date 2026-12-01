import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInvoices1796083200000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const table = this.tableName(queryRunner);
    await queryRunner.query(`
      CREATE TABLE ${table} (
        id uuid CONSTRAINT pk_invoices PRIMARY KEY,
        checkout_id uuid NOT NULL CONSTRAINT uq_invoices_checkout_id UNIQUE,
        order_id uuid NOT NULL CONSTRAINT uq_invoices_order_id UNIQUE,
        table_id uuid NOT NULL,
        staff_id uuid NOT NULL,
        items jsonb NOT NULL CONSTRAINT ck_invoices_items CHECK (
          CASE WHEN jsonb_typeof(items) = 'array'
            THEN jsonb_array_length(items) > 0 ELSE false END
        ),
        total_amount bigint NOT NULL CONSTRAINT ck_invoices_total_amount
          CHECK (total_amount BETWEEN 1 AND 9007199254740991),
        payment_method varchar(20) NOT NULL CONSTRAINT ck_invoices_payment_method
          CHECK (payment_method IN ('CASH', 'BANK_TRANSFER')),
        paid_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX idx_invoices_paid_at ON ${table}(paid_at)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE ${this.tableName(queryRunner)}`);
  }

  private tableName(queryRunner: QueryRunner): string {
    const { schema = 'public' } = queryRunner.connection.options as {
      schema?: string;
    };
    return `${queryRunner.connection.driver.escape(schema)}."invoices"`;
  }
}
