import { Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { today } from '../../dates'
import type { Facts } from './summary'

/** Only reads, across the tables of other features, because the figures need sums of all of them. */
@Injectable()
export class OverviewRepository {
  constructor(private readonly db: DataSource) {}

  /** Everything that belongs to the days by its month, its due date or the day the money moved. */
  async facts(propertyId: string, from: string, to: string): Promise<Facts> {
    const range = [propertyId, from, to]
    const [bills, money, expenses, stays, [{ rooms }]] = await Promise.all([
      this.db.query(
        `SELECT to_char(month, 'YYYY-MM') AS month, due_on::text AS "dueOn", room_id AS "roomId",
                room_code AS room, total, sent_at IS NOT NULL AS "isSent",
                (SELECT COALESCE(SUM(amount), 0)::int FROM payments WHERE invoice_id = invoices.id) AS paid,
                (SELECT COALESCE(SUM(quantity), 0)::int FROM invoice_lines
                  WHERE invoice_id = invoices.id AND kind = 'electricity') AS electricity,
                (SELECT COALESCE(SUM(quantity), 0)::int FROM invoice_lines
                  WHERE invoice_id = invoices.id AND kind = 'water') AS water
           FROM invoices JOIN leases ON leases.id = lease_id
          WHERE invoices.property_id = $1 AND voided_at IS NULL
            AND (month BETWEEN $2 AND $3 OR due_on BETWEEN $2 AND $3)`,
        range,
      ),
      this.db.query(
        `SELECT paid_on::text AS "on", to_char(month, 'YYYY-MM') AS month, amount
           FROM payments JOIN invoices ON invoices.id = invoice_id
          WHERE payments.property_id = $1 AND (month BETWEEN $2 AND $3 OR paid_on BETWEEN $2 AND $3)
          UNION ALL
         SELECT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date::text, to_char(month, 'YYYY-MM'), -credit
           FROM (SELECT move_outs.*, (date_trunc('month', ended_on) + interval '1 month')::date AS month FROM move_outs JOIN leases ON leases.id = lease_id) AS returned
          WHERE property_id = $1 AND undone_at IS NULL AND credit > 0
            AND (month BETWEEN $2 AND $3
              OR (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $2 AND $3)`,
        range,
      ),
      this.db.query(
        `SELECT spent_on::text AS "spentOn", to_char(month, 'YYYY-MM') AS month, category, amount
           FROM expenses
          WHERE property_id = $1 AND voided_at IS NULL
            AND (month BETWEEN $2 AND $3 OR spent_on BETWEEN $2 AND $3)`,
        range,
      ),
      this.db.query(
        `SELECT room_id AS "roomId", started_on::text AS "startedOn", ended_on::text AS "endedOn"
           FROM leases WHERE property_id = $1`,
        [propertyId],
      ),
      this.db.query('SELECT COUNT(*)::int AS rooms FROM rooms WHERE property_id = $1', [propertyId]),
    ])
    return { bills, money, expenses, stays, rooms }
  }

  /** The newest month that has begun and whose bills were all sent, or that got money. Otherwise the newest with bills. */
  async bestMonth(propertyId: string): Promise<string | null> {
    const [best] = await this.db.query(
      `SELECT to_char(month, 'YYYY-MM') AS month
         FROM (SELECT month, bool_and(sent_at IS NOT NULL) OR bool_or(EXISTS (
                        SELECT FROM payments WHERE invoice_id = invoices.id)) AS is_open
                 FROM invoices
                WHERE property_id = $1 AND voided_at IS NULL AND month <= $2 GROUP BY month) AS months
        ORDER BY is_open DESC, month DESC LIMIT 1`,
      [propertyId, today()],
    )
    return best?.month ?? null
  }
}
