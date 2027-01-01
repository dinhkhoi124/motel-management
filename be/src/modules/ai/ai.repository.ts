import { Injectable } from '@nestjs/common'
import { DataSource, IsNull, MoreThan, Not } from 'typeorm'
import { AiRun } from '../../database/entities/ai-run.entity'

export type NewAiRun = Omit<AiRun, 'id' | 'createdAt'>

@Injectable()
export class AiRepository {
  constructor(private readonly db: DataSource) {}

  /** How often the provider was asked since then. Only answers have a model, and a failure may cost money too. */
  countSince(time: Date): Promise<number> {
    const runs = { createdAt: MoreThan(time) }
    return this.db.getRepository(AiRun).count({
      where: [
        { ...runs, model: Not(IsNull()) },
        { ...runs, reason: 'error' },
      ],
    })
  }

  async save(run: NewAiRun): Promise<void> {
    await this.db.getRepository(AiRun).insert(run)
  }
}
