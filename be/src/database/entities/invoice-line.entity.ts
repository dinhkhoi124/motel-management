import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm'
import type { LineKind } from '../../modules/billing/bill'
import { Invoice } from './invoice.entity'

/** See the type Line in bill.ts for the meaning of the columns. */
@Entity('invoice_lines')
@Check(
  'invoice_lines_kind_check',
  "kind IN ('rent', 'refund', 'electricity', 'water', 'trash', 'internet', 'service', 'other', 'rounding', 'credit')",
)
export class InvoiceLine {
  @PrimaryColumn('uuid', { name: 'invoice_id', primaryKeyConstraintName: 'invoice_lines_pkey' })
  invoiceId: string

  @PrimaryColumn('integer', { primaryKeyConstraintName: 'invoice_lines_pkey' })
  position: number

  @Column('uuid', { name: 'property_id' })
  propertyId: string

  @Column('text')
  kind: LineKind

  @Column('text', { nullable: true })
  label: string | null

  @Column('integer', { name: 'from_value', nullable: true })
  from: number | null

  @Column('integer', { name: 'to_value', nullable: true })
  to: number | null

  @Column('integer', { nullable: true })
  quantity: number | null

  @Column('integer', { name: 'out_of', nullable: true })
  outOf: number | null

  @Column('integer', { name: 'unit_price', nullable: true })
  unitPrice: number | null

  @Column('integer')
  amount: number

  @ManyToOne(
    () => Invoice,
    (invoice) => invoice.lines,
  )
  @JoinColumn([
    {
      name: 'property_id',
      referencedColumnName: 'propertyId',
      foreignKeyConstraintName: 'invoice_lines_invoice_fkey',
    },
    {
      name: 'invoice_id',
      referencedColumnName: 'id',
      foreignKeyConstraintName: 'invoice_lines_invoice_fkey',
    },
  ])
  invoice?: Invoice
}
