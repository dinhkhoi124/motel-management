import { Check, Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

export type AiRunStatus = 'ai' | 'template'

/** One request for a text. Holds no prompt and no answer, because those contain personal data. */
@Entity('ai_runs')
@Index('ai_runs_created_at_idx', ['createdAt'])
@Check('ai_runs_status_check', `status IN ('ai', 'template')`)
export class AiRun {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'ai_runs_pkey' })
  id: string

  @Column('text')
  purpose: string

  /** Counts up when the instructions change, to compare how often the texts are good. */
  @Column('integer', { default: 1 })
  version: number

  @Column('text')
  status: AiRunStatus

  /** Why the template was used instead. */
  @Column('text', { nullable: true })
  reason: string | null

  @Column('text', { nullable: true })
  model: string | null

  @Column('integer', { name: 'input_tokens', nullable: true })
  inputTokens: number | null

  @Column('integer', { name: 'output_tokens', nullable: true })
  outputTokens: number | null

  @Column('integer', { name: 'duration_ms' })
  durationMs: number

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date
}
