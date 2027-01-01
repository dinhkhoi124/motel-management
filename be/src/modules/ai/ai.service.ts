import { Inject, Injectable, Logger } from '@nestjs/common'
import { AI_CLIENT, type AiAnswer, type AiClient } from './ai.client'
import { AiRepository, type NewAiRun } from './ai.repository'
import { hasUnknownNumber } from './numbers'

export interface TextRequest {
  purpose: string
  instructions: string
  /** Everything the AI may use. Leave out phone numbers, ID numbers and links. */
  facts: Record<string, string>
  /** The text to use when the AI is off, fails or writes a number of its own. */
  template: string
}

const RULES =
  'Write in Vietnamese. Use only the facts given. Copy every number exactly as written. Never add a number. Answer with the text only.'

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name)

  constructor(
    @Inject(AI_CLIENT) private readonly client: AiClient | null,
    private readonly repository: AiRepository,
  ) {}

  /** Always returns a usable text. A person reads it before it is sent. */
  async write(request: TextRequest): Promise<{ text: string; source: 'ai' | 'template' }> {
    const start = Date.now()
    let answer: AiAnswer | null = null
    let reason: string | null = null
    if (!this.client) reason = 'off'
    else {
      try {
        answer = await this.client.write(`${RULES}\n${request.instructions}`, JSON.stringify(request.facts))
        if (!answer.text) reason = 'empty'
        else if (hasUnknownNumber(answer.text, [...Object.values(request.facts), request.template]))
          reason = 'unknown_number'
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
      status: source,
      reason,
      model: answer?.model ?? null,
      inputTokens: answer?.inputTokens ?? null,
      outputTokens: answer?.outputTokens ?? null,
      durationMs: Date.now() - start,
    })
    return { text: answer && !reason ? answer.text : request.template, source }
  }

  private async record(run: NewAiRun): Promise<void> {
    try {
      await this.repository.save(run)
    } catch (error) {
      this.logger.error(error)
    }
  }
}
