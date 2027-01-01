import { Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { AiRun } from '../../database/entities/ai-run.entity'

export type NewAiRun = Omit<AiRun, 'id' | 'createdAt'>

@Injectable()
export class AiRepository {
  constructor(private readonly db: DataSource) {}

  async save(run: NewAiRun): Promise<void> {
    await this.db.getRepository(AiRun).insert(run)
  }
}
