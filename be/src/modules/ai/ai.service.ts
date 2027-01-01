import { Inject, Injectable, Logger } from '@nestjs/common'
import { ENV, type Env } from '../../config/env'
import { AI_CLIENT, type AiAnswer, type AiClient } from './ai.client'
import { AiRepository, type NewAiRun } from './ai.repository'
import { hasUnknownNumber } from './numbers'

export interface TextRequest {
  purpose: string
  /** Count up after changing the instructions. */
  version: number
  instructions: string
  /** Everything the AI may use. Leave out phone numbers, ID numbers and links. */
  facts: Record<string, string>
  /** The text to use when the AI is off, fails or writes a number of its own. */
  template: string
  /** Texts that must be in the answer, such as the amount to pay. */
  required?: string[]
}

const DAY = 24 * 60 * 60 * 1000

const RULES =
  'Write in Vietnamese. Use only the facts given. Copy every number exactly as written. Never add a number. Answer with the text only.'

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)

  constructor(
    @Inject(AI_CLIENT) private readonly client: AiClient | null,
    private readonly repository: AiRepository,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Always returns a usable text. A person reads it before it is sent. */
  async write(request: TextRequest): Promise<{ text: string; source: 'ai' | 'template' }> {
    const start = Date.now()
    let answer: AiAnswer | null = null
    let reason: string | null = null
    if (!this.client) reason = 'off'
    else if (await this.isUsedUp()) reason = 'limit'
    else {
      try {
        answer = await this.client.write(`${RULES}\n${request.instructions}`, JSON.stringify(request.facts))
        if (!answer.text) reason = 'empty'
        else if (hasUnknownNumber(answer.text, [...Object.values(request.facts), request.template]))
          reason = 'unknown_number'
        else if (request.required?.some((part) => !answer?.text.includes(part))) reason = 'missing_fact'
      } catch (error) {
        reason = 'error'
        // The message of the provider may repeat the request, so only its kind is logged.
        this.logger.warn(
          `AI failed for ${request.purpose}: ${error instanceof Error ? error.name : 'unknown'}`,
        )
      }
    }
    const source = answer && !reason ? 'ai' : 'template'
    await this.record({
      purpose: request.purpose,
      version: request.version,
      status: source,
      reason,
      model: answer?.model ?? null,
      inputTokens: answer?.inputTokens ?? null,
      outputTokens: answer?.outputTokens ?? null,
      durationMs: Date.now() - start,
    })
    return { text: answer && !reason ? answer.text : request.template, source }
  }

  /** A bound on the costs, also when somebody presses a button all day. */
  private async isUsedUp(): Promise<boolean> {
    return (await this.repository.countSince(new Date(Date.now() - DAY))) >= this.env.AI_DAILY_LIMIT
  }

  private async record(run: NewAiRun): Promise<void> {
    try {
      await this.repository.save(run)
    } catch (error) {
      this.logger.error(error)
    }
  }
}
