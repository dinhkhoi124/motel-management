import OpenAI from 'openai'
import type { AiAnswer, AiClient } from './ai.client'

export class OpenAiClient implements AiClient {
  private readonly openai: OpenAI

  constructor(
    apiKey: string,
    private readonly model: string,
    timeoutSeconds: number,
  ) {
    this.openai = new OpenAI({ apiKey, timeout: timeoutSeconds * 1000, maxRetries: 1 })
  }

  async write(instructions: string, input: string): Promise<AiAnswer> {
    const response = await this.openai.responses.create({
      model: this.model,
      instructions,
      input,
      max_output_tokens: 2000,
      store: false,
    })
    if (response.status !== 'completed') throw new Error(`OpenAI answered with status ${response.status}`)
    return {
      text: response.output_text.trim(),
      model: response.model,
      inputTokens: response.usage?.input_tokens ?? null,
      outputTokens: response.usage?.output_tokens ?? null,
    }
  }
}
